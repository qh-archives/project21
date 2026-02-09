import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'

const ASCII_CHARS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  '0', '1', '2', '3', '4', '5', '6', '7', '8', '9',
  '+', '-', '*', '/', '=', '<', '>', '@', '#', '%', '&',
  '.', ':', ';', '!', '?', '~', '^'
]

const PARTICLE_COUNT = 120

function FloatingAscii() {
  const groupRef = useRef()
  const particlesRef = useRef([])
  
  // Initialize particles on a sphere
  const particles = useMemo(() => {
    return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      // Distribute on sphere surface using fibonacci sphere
      const phi = Math.acos(1 - 2 * (i + 0.5) / PARTICLE_COUNT)
      const theta = Math.PI * (1 + Math.sqrt(5)) * i
      
      const radius = 12 + Math.random() * 8 // Varying radius for depth
      
      return {
        char: ASCII_CHARS[Math.floor(Math.random() * ASCII_CHARS.length)],
        phi,
        theta,
        radius,
        speed: 0.02 + Math.random() * 0.03, // Very slow orbit speed
        orbitOffset: Math.random() * Math.PI * 2,
        size: 0.3 + Math.random() * 0.5,
        opacity: 0.3 + Math.random() * 0.4
      }
    })
  }, [])

  useFrame((state) => {
    const time = state.clock.getElapsedTime()
    
    particlesRef.current.forEach((ref, i) => {
      if (!ref) return
      
      const particle = particles[i]
      
      // Slow orbital movement around the sphere
      const currentTheta = particle.theta + time * particle.speed
      const currentPhi = particle.phi + Math.sin(time * 0.1 + particle.orbitOffset) * 0.1
      
      // Convert spherical to cartesian coordinates
      const x = particle.radius * Math.sin(currentPhi) * Math.cos(currentTheta)
      const y = particle.radius * Math.sin(currentPhi) * Math.sin(currentTheta)
      const z = particle.radius * Math.cos(currentPhi) - 10 // Push back in space
      
      ref.position.set(x, y, z)
      
      // Face the camera slightly
      ref.rotation.z = time * 0.05 + particle.orbitOffset
    })
  })

  return (
    <group ref={groupRef}>
      {particles.map((particle, index) => (
        <Text
          key={index}
          ref={(el) => (particlesRef.current[index] = el)}
          fontSize={particle.size}
          color="#1a1a1a"
          anchorX="center"
          anchorY="middle"
          fillOpacity={particle.opacity}
        >
          {particle.char}
        </Text>
      ))}
    </group>
  )
}

export default FloatingAscii
