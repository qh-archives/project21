import React, { useRef, useMemo, useState } from 'react'
import { useFrame, useLoader, extend } from '@react-three/fiber'
import * as THREE from 'three'
import { shaderMaterial } from '@react-three/drei'

const PARTICLE_COUNT = 16
const DEFAULT_RADIUS = 6
const MIN_RADIUS = 2
const MAX_RADIUS = 10

// Image paths
const IMAGE_PATHS = [
  '/img1.png',
  '/img2.png',
  '/img3.png',
  '/img4.png',
  '/img5.png',
  '/img6.png',
  '/img7.png',
  '/img8.png',
  '/img9.png',
  '/img10.png',
  '/img11.png',
  '/img12.png',
  '/img13.png',
  '/img14.png',
  '/img15.png',
  '/img16.png'
]

// Custom X-ray shader material
const XRayMaterial = shaderMaterial(
  {
    uTexture: null,
    uOpacity: 1.0,
    uGlowIntensity: 0.3,
    uTime: 0
  },
  // Vertex shader
  `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  // Fragment shader - Subtle glow effect
  `
    uniform sampler2D uTexture;
    uniform float uOpacity;
    uniform float uGlowIntensity;
    uniform float uTime;
    varying vec2 vUv;
    
    void main() {
      vec4 texColor = texture2D(uTexture, vUv);
      
      // Keep original colors
      vec3 originalColor = texColor.rgb;
      
      // Calculate brightness for glow
      float brightness = dot(originalColor, vec3(0.299, 0.587, 0.114));
      
      // Subtle glow on bright areas
      float glow = pow(brightness, 1.5) * uGlowIntensity;
      
      // Add subtle blue-white glow overlay
      vec3 glowColor = originalColor + vec3(glow * 0.3, glow * 0.4, glow * 0.5);
      
      // Slight contrast boost
      glowColor = mix(originalColor, glowColor, 0.4);
      
      // Add very subtle edge glow
      vec2 center = vUv - 0.5;
      float dist = length(center);
      float edgeGlow = smoothstep(0.5, 0.35, dist) * 0.05 * uGlowIntensity;
      glowColor += vec3(edgeGlow);
      
      // Final output - original image with subtle glow
      gl_FragColor = vec4(glowColor, texColor.a * uOpacity);
    }
  `
)

extend({ XRayMaterial })

function ImageCard({ texture, index, totalCount, radius, rotation }) {
  const meshRef = useRef()
  const materialRef = useRef()
  
  // Calculate aspect ratio from texture
  const aspectRatio = useMemo(() => {
    if (texture && texture.image) {
      return texture.image.width / texture.image.height
    }
    return 0.75
  }, [texture])

  // Base angle for this card in the circle
  const baseAngle = (index / totalCount) * Math.PI * 2

  useFrame((state) => {
    if (!meshRef.current) return

    // Calculate position on the rotating circle
    const angle = baseAngle + rotation
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const y = 0

    meshRef.current.position.set(x, y, z)

    // Scale based on Z position (depth) for 3D effect
    const normalizedZ = (z + radius) / (radius * 2)
    const depthScale = 0.4 + normalizedZ * 1.2
    const baseScale = 2.5
    const width = baseScale * aspectRatio * depthScale
    const height = baseScale * depthScale
    meshRef.current.scale.set(width, height, 1)

    // Adjust opacity and glow based on depth
    if (materialRef.current) {
      materialRef.current.uOpacity = 0.6 + normalizedZ * 0.3
      materialRef.current.uGlowIntensity = 0.2 + normalizedZ * 0.4
      materialRef.current.uTime = state.clock.getElapsedTime()
    }
  })

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[1, 1]} />
      <xRayMaterial
        ref={materialRef}
        uTexture={texture}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.NormalBlending}
      />
    </mesh>
  )
}

function SpaceParticles({ handData }) {
  const groupRef = useRef()
  const currentRadiusRef = useRef(DEFAULT_RADIUS)
  const currentRotationRef = useRef(0)
  const currentTiltXRef = useRef(0)
  const currentTiltZRef = useRef(0)
  const lastLeftHandXRef = useRef(null)
  const lastRightHandPosRef = useRef(null)
  const [radius, setRadius] = useState(DEFAULT_RADIUS)
  const [rotation, setRotation] = useState(0)

  // Load all textures
  const textures = useLoader(THREE.TextureLoader, IMAGE_PATHS)

  useFrame(() => {
    const leftHand = handData.left
    const rightHand = handData.right

    // RIGHT HAND PINCH: Control rotation (spin carousel)
    if (rightHand && rightHand.isPinching) {
      const rightHandX = rightHand.palmCenter.x
      
      if (lastLeftHandXRef.current !== null) {
        const xDelta = rightHandX - lastLeftHandXRef.current
        currentRotationRef.current -= xDelta * 8
      }
      
      lastLeftHandXRef.current = rightHandX
    } else {
      lastLeftHandXRef.current = null
    }

    // LEFT HAND PINCH: Control radius AND 3D tilt
    if (leftHand && leftHand.isPinching) {
      // Pinch amount controls radius
      const pinchAmount = Math.max(0, Math.min(1, (0.1 - leftHand.pinchDistance) / 0.08))
      const targetRadius = MAX_RADIUS - pinchAmount * (MAX_RADIUS - MIN_RADIUS)
      currentRadiusRef.current += (targetRadius - currentRadiusRef.current) * 0.15
      
      // Hand position controls 3D tilt
      const leftHandX = leftHand.palmCenter.x
      const leftHandY = leftHand.palmCenter.y
      
      if (lastRightHandPosRef.current !== null) {
        const xDelta = leftHandX - lastRightHandPosRef.current.x
        const yDelta = leftHandY - lastRightHandPosRef.current.y
        
        // Vertical movement = tilt carousel forward/backward (X-axis)
        currentTiltXRef.current += yDelta * 4
        
        // Horizontal movement = tilt carousel sideways (Z-axis)
        currentTiltZRef.current -= xDelta * 3
      }
      
      lastRightHandPosRef.current = { x: leftHandX, y: leftHandY }
    } else {
      lastRightHandPosRef.current = null
      // Slowly return radius to default when not pinching
      currentRadiusRef.current += (DEFAULT_RADIUS - currentRadiusRef.current) * 0.05
      // Slowly return to neutral tilt when not pinching
      currentTiltXRef.current *= 0.95
      currentTiltZRef.current *= 0.95
    }

    // Apply 3D rotation to the group
    if (groupRef.current) {
      groupRef.current.rotation.x = currentTiltXRef.current
      groupRef.current.rotation.z = currentTiltZRef.current
    }

    setRadius(currentRadiusRef.current)
    setRotation(currentRotationRef.current)
  })

  return (
    <group ref={groupRef}>
      {textures.map((texture, index) => (
        <ImageCard
          key={index}
          texture={texture}
          index={index}
          totalCount={PARTICLE_COUNT}
          radius={radius}
          rotation={rotation}
        />
      ))}
    </group>
  )
}

export default SpaceParticles
