import React from 'react'
import { useLoader } from '@react-three/fiber'
import * as THREE from 'three'

function SpaceBackground() {
  const texture = useLoader(THREE.TextureLoader, '/background.png')

  return (
    <mesh position={[0, 0, -20]}>
      <planeGeometry args={[60, 60]} />
      <meshBasicMaterial
        map={texture}
        depthWrite={false}
      />
    </mesh>
  )
}

export default SpaceBackground
