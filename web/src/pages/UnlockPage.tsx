import { useEffect, useRef, useState } from 'react'
import { useAppData } from '../context/AppDataContext'
import type { CameraMode, DoorStatus } from '../types'
import { captureImageFromVideo, createId } from '../utils'

const UnlockPage = () => {
  const { addAccessLogEntry, mainDoor, doors } = useAppData()
  const [doorStates, setDoorStates] = useState<Record<string, DoorStatus>>(() =>
    doors.reduce((acc, door) => {
      acc[door.id] = 'Đang khoá'
      return acc
    }, {} as Record<string, DoorStatus>),
  )
  const [feedback, setFeedback] = useState<string>('')
  const [isProcessing, setIsProcessing] = useState<boolean>(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>('idle')
  const [cameraMessage, setCameraMessage] = useState<string>(
    'Camera đang tắt. Nhấn "Quét Face ID" để bắt đầu quét.',
  )
  const [cameraError, setCameraError] = useState<string>('')
  const [scanCountdown, setScanCountdown] = useState<number>(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    return () => {
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])


  const stopCamera = () => {
    const stream = streamRef.current
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }

  const startCamera = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ truy cập camera.')
      setCameraMessage('Không thể bật camera trên trình duyệt này.')
      setCameraMode('error')
      return false
    }

    try {
      setCameraError('')

      if (streamRef.current) {
        if (videoRef.current && videoRef.current.srcObject !== streamRef.current) {
          videoRef.current.srcObject = streamRef.current
        }
        return true
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }
      return true
    } catch (error) {
      console.error('Lỗi khi truy cập camera:', error)
      setCameraError(
        'Không thể truy cập camera. Vui lòng kiểm tra quyền truy cập và thử lại.',
      )
      setCameraMessage('Không thể bật camera. Kiểm tra quyền truy cập.')
      setCameraMode('error')
      stopCamera()
      return false
    }
  }

  const handleOpenDoor = async () => {
    if (isProcessing) {
      return
    }

    setIsProcessing(true)
    setFeedback('')
    setCameraError('')
    setCameraMode('idle')
    setCameraMessage('Đang khởi động camera...')

    const cameraStarted = await startCamera()

    if (!cameraStarted) {
      setFeedback('Không thể mở cửa vì camera không hoạt động.')
      setIsProcessing(false)
      return
    }

    setCameraMode('scanning')
    setCameraMessage('Đang quét khuôn mặt...')
    setScanCountdown(5)

    const images: Blob[] = []
    const captureInterval = window.setInterval(async () => {
      if (videoRef.current && videoRef.current.readyState === 4) {
        try {
          const imageBlob = await captureImageFromVideo(videoRef.current)
          images.push(imageBlob)
        } catch (error) {
          console.error('Lỗi khi chụp ảnh:', error)
        }
      }
    }, 250)

    const countdownInterval = window.setInterval(() => {
      setScanCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(countdownInterval)
          window.clearInterval(captureInterval)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    window.setTimeout(async () => {
      window.clearInterval(countdownInterval)
      window.clearInterval(captureInterval)
      setScanCountdown(0)

      try {
        const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
        const recognizeUrl = `${host}/recognize`
        const recognizeFormData = new FormData()

        images.forEach((imageBlob, index) => {
          recognizeFormData.append('images', imageBlob, `scan${index + 1}.jpg`)
        })

        const recognizeResponse = await fetch(recognizeUrl, {
          method: 'POST',
          body: recognizeFormData,
        })

        if (!recognizeResponse.ok) {
          throw new Error(`Recognize API error: ${recognizeResponse.status}`)
        }

        const result = await recognizeResponse.json()

        if (result.status === 'success') {
          const eventTime = new Date().toISOString()

          setDoorStates((prev) => ({
            ...prev,
            [mainDoor.id]:'Hoàn tất',
          }))

          addAccessLogEntry({
            id: createId('log'),
            time: eventTime,
            doorName: mainDoor.name,
            faceName: result.person,
            message: `Mở cửa cho ${result.person} tại ${mainDoor.name}`,
          })

          setFeedback(
            `Đã xác nhận Face ID cho ${result.person}. Nhận diện: ${result.correct}/${result.total} ảnh khớp. Mời quét thẻ để mở cửa.`,
          )
          setCameraMode('success')
          setCameraMessage(
            `Xác thực thành công! ${result.person} đã được phép qua cửa (${result.correct}/${result.total} ảnh khớp).`,
          )
          stopCamera()

          window.setTimeout(() => {
            setCameraMode('idle')
            setCameraMessage('Camera đang tắt. Nhấn "Quét Face ID" để bắt đầu quét.')
            setCameraError('')
          }, 2000)

          window.setTimeout(() => {
            setDoorStates((prev) => ({
              ...prev,
              [mainDoor.id]: 'Đang khoá',
            }))
          }, 10_000)
        } else {
          // result.status === 'fail'
          const votesInfo = result.votes ? Object.entries(result.votes).map(([name, votes]) => `${name}: ${votes}`).join(', ') : 'Không có'
          setFeedback(
            `Nhận diện thất bại. Không khớp với khuôn mặt đã đăng ký. Tổng số ảnh: ${result.total}. Kết quả bỏ phiếu: ${votesInfo}`,
          )
          setCameraMode('error')
          setCameraMessage(
            `Nhận diện thất bại. Không nhận diện được khuôn mặt đã đăng ký. Tổng số ảnh: ${result.total}.`,
          )
          stopCamera()

          window.setTimeout(() => {
            setCameraMode('idle')
            setCameraMessage('Camera đang tắt. Nhấn "Quét Face ID" để bắt đầu quét.')
            setCameraError('')
          }, 3000)
        }
      } catch (error) {
        console.error('Lỗi khi nhận diện khuôn mặt:', error)
        setFeedback('Không thể nhận diện khuôn mặt. Vui lòng kiểm tra kết nối và thử lại.')
        setCameraMode('error')
        setCameraMessage('Nhận diện thất bại. Vui lòng thử lại.')
        stopCamera()

        window.setTimeout(() => {
          setCameraMode('idle')
          setCameraMessage('Camera đang tắt. Nhấn "Quét Face ID để bắt đầu quét.')
          setCameraError('')
        }, 3000)
      } finally {
        setIsProcessing(false)
      }
    }, 5000)
  }

  const statusLabel =
    cameraMode === 'scanning'
      ? 'Đang quét'
      : cameraMode === 'success'
        ? 'Xác thực'
        : cameraMode === 'error'
          ? 'Lỗi camera'
          : 'Sẵn sàng'

  const statusClass =
    cameraMode === 'scanning'
      ? 'status-dot status-dot--scanning'
      : cameraMode === 'success'
        ? 'status-dot status-dot--success'
        : cameraMode === 'error'
          ? 'status-dot status-dot--error'
          : 'status-dot status-dot--idle'

  const cameraFrameClass =
    cameraMode === 'scanning' || cameraMode === 'success'
      ? 'camera-frame camera-frame--active'
      : 'camera-frame'

  const cameraOverlayMessage =
    cameraMode === 'scanning'
      ? 'Giữ khuôn mặt ổn định để hoàn tất xác thực.'
      : cameraMode === 'success'
        ? 'Cửa mở thành công. Vui lòng di chuyển qua cửa.'
        : cameraMode === 'error'
          ? 'Không thể truy cập camera. Kiểm tra lại quyền hoặc thiết bị.'
          : 'Nhấn "Quét Face ID" để bật camera và bắt đầu quét.'

  return (
    <div className="app__grid">
      <section className="panel panel--control">
        <header>
          <h2>Mở cửa</h2>
          <span
            className={`status-tag ${
              doorStates[mainDoor.id] === 'Hoàn tất' ? 'status-tag--open' : 'status-tag--locked'
            }`}
          >
            {doorStates[mainDoor.id]}
          </span>
        </header>
        <p className="panel__hint">
          {mainDoor.name} · {mainDoor.location}
        </p>

        <button
          type="button"
          className="primary-button"
          onClick={handleOpenDoor}
          disabled={isProcessing}
        >
          {scanCountdown > 0
            ? `Đang quét... ${scanCountdown}s`
            : isProcessing
              ? 'Đang xử lý...'
              : 'Quét Face ID'}
        </button>

        {feedback && <p className="feedback feedback--info">{feedback}</p>}
      </section>

      <section className="panel panel--camera">
        <header>
          <h2>Camera trực tiếp</h2>
          <span className={statusClass}>{statusLabel}</span>
        </header>
        <div className="camera-view">
          <video ref={videoRef} autoPlay playsInline muted className="camera-video" />
          <div className="camera-overlay">
            <div className={cameraFrameClass} />
            {scanCountdown > 0 && cameraMode === 'scanning' && (
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  background: 'rgba(0, 0, 0, 0.7)',
                  color: 'white',
                  padding: '1rem 2rem',
                  borderRadius: '8px',
                  fontSize: '2rem',
                  fontWeight: 'bold',
                  zIndex: 10,
                }}
              >
                {scanCountdown}
              </div>
            )}
            {cameraError ? <p className="camera-error">{cameraError}</p> : <p>{cameraOverlayMessage}</p>}
          </div>
        </div>
        <div className="camera-meta">
          <p>
            <strong>Trạng thái:</strong> {cameraMessage}
          </p>
          <p className="camera-meta__hint">
            Gợi ý: Ánh sáng tốt và khuôn mặt chính diện giúp nhận diện chính xác hơn.
          </p>
        </div>
      </section>
    </div>
  )
}

export default UnlockPage

