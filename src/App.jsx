import React, { useRef, useEffect, useState, useCallback, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import SpaceParticles from './components/SpaceParticles'
import FloatingAscii from './components/FloatingAscii'
import { HandTracker } from './hooks/useHandTracking'

// Hand landmark connections for drawing skeleton
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16], // Ring
  [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [5, 9], [9, 13], [13, 17]              // Palm
]

function App() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [handData, setHandData] = useState({ left: null, right: null })
  const [status, setStatus] = useState('loading')
  const [handsVisible, setHandsVisible] = useState(false)
  const handTrackerRef = useRef(null)

  // Draw hand landmarks on canvas
  const drawHandLandmarks = useCallback((landmarks, ctx, width, height, isLeft) => {
    if (!landmarks || !ctx) return

    const color = '#ffffff'
    
    // Draw connections
    ctx.strokeStyle = color
    ctx.lineWidth = 3
    HAND_CONNECTIONS.forEach(([start, end]) => {
      const startPoint = landmarks[start]
      const endPoint = landmarks[end]
      ctx.beginPath()
      ctx.moveTo(startPoint.x * width, startPoint.y * height)
      ctx.lineTo(endPoint.x * width, endPoint.y * height)
      ctx.stroke()
    })

    // Draw landmarks
    landmarks.forEach((landmark, i) => {
      const x = landmark.x * width
      const y = landmark.y * height
      
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, 2 * Math.PI)
      ctx.fillStyle = '#ffffff' // All landmarks white
      ctx.fill()
    })
  }, [])

  const handleHandResults = useCallback((results) => {
    // Draw landmarks on canvas
    const canvas = canvasRef.current
    const video = videoRef.current
    if (canvas && video) {
      const ctx = canvas.getContext('2d')
      canvas.width = video.videoWidth || 640
      canvas.height = video.videoHeight || 480
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      if (results.multiHandLandmarks) {
        results.multiHandLandmarks.forEach((landmarks, index) => {
          const handedness = results.multiHandedness[index]
          const isLeft = handedness.label === 'Right' // Mirrored
          drawHandLandmarks(landmarks, ctx, canvas.width, canvas.height, isLeft)
        })
      }
    }

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      setHandsVisible(true)
      const newHandData = { left: null, right: null }
      
      results.multiHandLandmarks.forEach((landmarks, index) => {
        const handedness = results.multiHandedness[index]
        const isLeft = handedness.label === 'Right' // Mirrored
        
        // Key landmarks
        const wrist = landmarks[0]
        const indexMcp = landmarks[5]
        const pinkyMcp = landmarks[17]
        const indexTip = landmarks[8]
        const thumbTip = landmarks[4]
        const middleMcp = landmarks[9]
        
        // Palm center
        const palmCenter = {
          x: (wrist.x + indexMcp.x + pinkyMcp.x + middleMcp.x) / 4,
          y: (wrist.y + indexMcp.y + pinkyMcp.y + middleMcp.y) / 4,
          z: (wrist.z + indexMcp.z + pinkyMcp.z + middleMcp.z) / 4
        }
        
        // Pinch distance
        const pinchDistance = Math.sqrt(
          Math.pow(indexTip.x - thumbTip.x, 2) +
          Math.pow(indexTip.y - thumbTip.y, 2) +
          Math.pow(indexTip.z - thumbTip.z, 2)
        )
        
        // Hand rotation angle (based on wrist to middle finger direction)
        const handAngle = Math.atan2(
          middleMcp.y - wrist.y,
          middleMcp.x - wrist.x
        )
        
        const handInfo = {
          landmarks,
          palmCenter,
          indexTip,
          thumbTip,
          pinchDistance,
          isPinching: pinchDistance < 0.08,
          handAngle,
          wrist,
          middleMcp
        }
        
        if (isLeft) {
          newHandData.left = handInfo
        } else {
          newHandData.right = handInfo
        }
      })
      
      setHandData(newHandData)
    } else {
      setHandsVisible(false)
      setHandData({ left: null, right: null })
    }
  }, [drawHandLandmarks])

  useEffect(() => {
    let isMounted = true

    const initHandTracking = async () => {
      if (!videoRef.current) return

      try {
        setStatus('loading')
        const tracker = new HandTracker(videoRef.current, handleHandResults)
        handTrackerRef.current = tracker
        await tracker.start()
        if (isMounted) {
          setStatus('active')
        }
      } catch (error) {
        console.error('Failed to initialize hand tracking:', error)
        if (isMounted) {
          setStatus('error')
        }
      }
    }

    initHandTracking()

    return () => {
      isMounted = false
      if (handTrackerRef.current) {
        handTrackerRef.current.stop()
      }
    }
  }, [handleHandResults])

  const getStatusText = () => {
    if (status === 'loading') return '○ Loading MediaPipe...'
    if (status === 'error') return '✕ Camera access denied'
    if (handsVisible) return '● Hands Detected'
    return '○ Show your hands'
  }

  const getStatusClass = () => {
    if (status === 'error') return 'status error'
    if (status === 'loading') return 'status loading'
    if (handsVisible) return 'status connected'
    return 'status waiting'
  }

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {/* Background overlay - under the main background */}
      <div 
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundImage: 'url(/background-overlay.png)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          opacity: 0.3,
          pointerEvents: 'none',
          zIndex: -1
        }}
      />
      <Canvas
        camera={{ position: [0, 0, 12], fov: 60 }}
        style={{ background: 'transparent', position: 'relative', zIndex: 2 }}
        gl={{ alpha: true }}
      >
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} />
        <FloatingAscii />
        <Suspense fallback={null}>
          <SpaceParticles handData={handData} />
        </Suspense>
      </Canvas>
      
      {/* macOS-style window frame */}
      <div style={{
        position: 'fixed',
        bottom: 20,
        right: 20,
        width: 220,
        background: '#e8e8e8',
        borderRadius: 8,
        boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        zIndex: 100,
        overflow: 'hidden'
      }}>
        {/* Title bar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 10px',
          background: '#d8d8d8',
          borderBottom: '1px solid #c0c0c0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Window controls - monochromatic */}
            <div style={{ display: 'flex', gap: 5 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#333333' }} />
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#888888' }} />
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#cccccc' }} />
            </div>
            <span style={{ fontSize: 11, color: '#333', fontWeight: 500 }}>queenie</span>
          </div>
          <span style={{ fontSize: 10, color: '#666', background: '#f0f0f0', padding: '2px 8px', borderRadius: 4 }}>Open with Preview</span>
        </div>
        {/* Video container */}
        <div style={{ position: 'relative', width: 220, height: 220, background: '#000' }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ 
              width: '100%', 
              height: '100%', 
              objectFit: 'cover',
              transform: 'scaleX(-1)', 
              filter: 'grayscale(100%)' 
            }}
          />
          <canvas 
            ref={canvasRef}
            style={{ 
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%', 
              height: '100%', 
              transform: 'scaleX(-1)', 
              pointerEvents: 'none'
            }}
          />
        </div>
      </div>
    </div>
  )
}

export default App
