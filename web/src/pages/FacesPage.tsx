import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useAppData } from '../context/AppDataContext'
import { captureImageFromVideo, createId, toTimeLabel } from '../utils'

const FacesPage = () => {
  const { faces, setFaces, refreshFaces } = useAppData()
  const [newFaceName, setNewFaceName] = useState<string>('')
  const [newFaceRole, setNewFaceRole] = useState<string>('Nhân viên')
  const [newFaceNote, setNewFaceNote] = useState<string>('')
  const [faceFeedback, setFaceFeedback] = useState<string>('')
  const [isProcessing, setIsProcessing] = useState<boolean>(false)
  const [isCapturing, setIsCapturing] = useState<boolean>(false)
  const [captureCountdown, setCaptureCountdown] = useState<number>(0)
  const addFaceVideoRef = useRef<HTMLVideoElement>(null)
  const addFaceStreamRef = useRef<MediaStream | null>(null)
  const [editingFaceId, setEditingFaceId] = useState<string | null>(null)
  const [editFaceName, setEditFaceName] = useState<string>('')
  const [editFaceRole, setEditFaceRole] = useState<string>('Nhân viên')
  const [editFaceNote, setEditFaceNote] = useState<string>('')
  const [updateFeedback, setUpdateFeedback] = useState<string>('')
  const [isUpdating, setIsUpdating] = useState<boolean>(false)

  useEffect(() => {
    return () => {
      stopAddFaceCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const stopAddFaceCamera = () => {
    const stream = addFaceStreamRef.current
    if (stream) {
      stream.getTracks().forEach((track) => track.stop())
      addFaceStreamRef.current = null
    }

    if (addFaceVideoRef.current) {
      addFaceVideoRef.current.srcObject = null
    }
  }

  useEffect(() => {
    if (!editingFaceId) {
      setEditFaceName('')
      setEditFaceRole('Nhân viên')
      setEditFaceNote('')
      return
    }

    const currentFace = faces.find((face) => face.id === editingFaceId)
    if (currentFace) {
      setEditFaceName(currentFace.name)
      setEditFaceRole(currentFace.role || 'Nhân viên')
      setEditFaceNote(currentFace.note || '')
    }
  }, [editingFaceId, faces])

  const handleAddFace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!newFaceName.trim()) {
      setFaceFeedback('Tên khuôn mặt không được bỏ trống.')
      return
    }

    if (isCapturing) {
      return
    }

    setIsProcessing(true)
    setFaceFeedback('')
    setIsCapturing(true)
    setCaptureCountdown(10)

    try {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        throw new Error('Trình duyệt không hỗ trợ truy cập camera.')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      addFaceStreamRef.current = stream
      if (addFaceVideoRef.current) {
        addFaceVideoRef.current.srcObject = stream
      }

      const images: Blob[] = []
      const captureInterval = window.setInterval(async () => {
        if (addFaceVideoRef.current && addFaceVideoRef.current.readyState === 4) {
          try {
            const imageBlob = await captureImageFromVideo(addFaceVideoRef.current)
            images.push(imageBlob)
          } catch (error) {
            console.error('Lỗi khi chụp ảnh:', error)
          }
        }
      }, 500)

      const countdownInterval = window.setInterval(() => {
        setCaptureCountdown((prev) => {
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
        setIsCapturing(false)
        setCaptureCountdown(0)

        try {
          stopAddFaceCamera()

          const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
          const uploadUrl = `${host}/upload_face`
          const uploadFormData = new FormData()

          uploadFormData.append('name', newFaceName.trim())
          uploadFormData.append('role', newFaceRole)
          uploadFormData.append('note', newFaceNote.trim())
          images.forEach((imageBlob, index) => {
            uploadFormData.append('images', imageBlob, `face${index + 1}.jpg`)
          })

          const uploadResponse = await fetch(uploadUrl, {
            method: 'POST',
            body: uploadFormData,
          })

          if (!uploadResponse.ok) {
            throw new Error(`Upload API error: ${uploadResponse.status}`)
          }

          const newFace = {
            id: createId('face'),
            name: newFaceName.trim(),
            role: newFaceRole,
            note: newFaceNote.trim() || undefined,
            createdAt: new Date().toISOString(),
          }

          setFaces((prev) => [newFace, ...prev])
          setNewFaceName('')
          setNewFaceRole('Nhân viên')
          setNewFaceNote('')
          setFaceFeedback(`Đã thêm khuôn mặt mới: ${newFace.name}`)
        } catch (error) {
          console.error('Lỗi khi thêm khuôn mặt:', error)
          setFaceFeedback('Không thể thêm khuôn mặt. Vui lòng kiểm tra kết nối và thử lại.')
          stopAddFaceCamera()
        } finally {
          setIsProcessing(false)
        }
      }, 10000)
    } catch (error) {
      console.error('Lỗi khi mở camera:', error)
      setFaceFeedback('Không thể truy cập camera. Vui lòng kiểm tra quyền truy cập.')
      setIsCapturing(false)
      setCaptureCountdown(0)
      setIsProcessing(false)
      stopAddFaceCamera()
    }
  }

  const handleSelectFaceToEdit = (faceId: string) => {
    if (isUpdating) {
      return
    }
    setUpdateFeedback('')
    setEditingFaceId(faceId)
  }

  const handleCancelEdit = () => {
    setEditingFaceId(null)
    setEditFaceName('')
    setEditFaceRole('Nhân viên')
    setEditFaceNote('')
    setUpdateFeedback('')
  }

  const handleDeleteFace = async (faceId: string, faceName: string) => {
    if (isUpdating) {
      return
    }

    const confirmed = window.confirm(`Bạn có chắc muốn xóa "${faceName}"?\n\nThao tác này sẽ xóa:\n- Dữ liệu trong database\n- Thư mục ảnh trong dataset\n- Train lại model (mất vài phút)`)
    
    if (!confirmed) {
      return
    }

    setIsUpdating(true)
    setUpdateFeedback('Đang xóa...')

    try {
      const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
      const deleteUrl = `${host}/faces/${faceId}`
      const response = await fetch(deleteUrl, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error(`Delete API error: ${response.status}`)
      }

      // Xóa khỏi state local
      setFaces((prev) => prev.filter((f) => f.id !== faceId))
      
      setUpdateFeedback(`Đã xóa "${faceName}" thành công.`)
      
      // Clear feedback sau 3 giây
      setTimeout(() => setUpdateFeedback(''), 3000)
    } catch (error) {
      console.error('Lỗi khi xóa khuôn mặt:', error)
      setUpdateFeedback('Không thể xóa khuôn mặt. Vui lòng thử lại.')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleUpdateFace = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!editingFaceId) {
      setUpdateFeedback('Vui lòng chọn khuôn mặt cần chỉnh sửa.')
      return
    }

    if (!editFaceName.trim()) {
      setUpdateFeedback('Tên khuôn mặt không được bỏ trống.')
      return
    }

    setIsUpdating(true)
    setUpdateFeedback('')

    try {
      const host = import.meta.env.HOST || import.meta.env.VITE_HOST || ''
      const updateUrl = `${host}/faces`
      const response = await fetch(updateUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: editingFaceId,
          name: editFaceName.trim(),
          role: editFaceRole,
          note: editFaceNote.trim(),
        }),
      })

      if (!response.ok) {
        throw new Error(`Faces update API error: ${response.status}`)
      }

      const refreshed = await refreshFaces()

      if (!refreshed) {
        throw new Error('Không thể tải lại danh sách khuôn mặt sau khi cập nhật.')
      }

      setUpdateFeedback('Đã cập nhật khuôn mặt thành công.')
    } catch (error) {
      console.error('Lỗi khi cập nhật khuôn mặt:', error)
      setUpdateFeedback('Không thể cập nhật khuôn mặt. Vui lòng thử lại.')
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="app__grid">
      <section className="panel panel--faces">
        <header>
          <h2>Danh sách khuôn mặt</h2>
          <span className="badge">{faces.length}</span>
        </header>

        {editingFaceId && (
          <form className="face-form face-form--edit" onSubmit={handleUpdateFace} style={{ marginBottom: '1.5rem' }}>
            <h3>Chỉnh sửa khuôn mặt</h3>
            <div className="field">
              <label htmlFor="edit-face-name">Họ tên</label>
              <input
                id="edit-face-name"
                type="text"
                value={editFaceName}
                onChange={(event) => setEditFaceName(event.target.value)}
                disabled={isUpdating}
              />
            </div>
            <div className="field">
              <label htmlFor="edit-face-role">Vai trò</label>
              <select
                id="edit-face-role"
                value={editFaceRole}
                onChange={(event) => setEditFaceRole(event.target.value)}
                disabled={isUpdating}
              >
                <option value="Nhân viên">Nhân viên</option>
                <option value="Quản trị viên">Quản trị viên</option>
                <option value="Khách">Khách</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="edit-face-note">Ghi chú</label>
              <textarea
                id="edit-face-note"
                rows={3}
                placeholder="Thông tin bổ sung"
                value={editFaceNote}
                onChange={(event) => setEditFaceNote(event.target.value)}
                disabled={isUpdating}
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="submit" className="secondary-button" disabled={isUpdating}>
                {isUpdating ? 'Đang cập nhật...' : 'Lưu thay đổi'}
              </button>
              <button type="button" className="ghost-button" onClick={handleCancelEdit} disabled={isUpdating}>
                Hủy
              </button>
            </div>
            {updateFeedback && <p className="feedback">{updateFeedback}</p>}
          </form>
        )}

        <ul className="face-list">
          {faces.map((faceItem) => (
            <li key={faceItem.id}>
              <div className="face-list__avatar" aria-hidden>
                {faceItem.name
                  .split(' ')
                  .filter(Boolean)
                  .slice(-2)
                  .map((chunk) => chunk[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div>
                <p className="face-list__name">{faceItem.name}</p>
                <p className="face-list__meta">
                  {faceItem.role} · {toTimeLabel(faceItem.createdAt)}
                </p>
                {faceItem.note && <p className="face-list__note">Ghi chú: {faceItem.note}</p>}
              </div>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem', alignItems: 'center'}}>
                <button
                  type="button"
                  className={`ghost-button${editingFaceId === faceItem.id ? ' ghost-button--active' : ''}`}
                  onClick={() => handleSelectFaceToEdit(faceItem.id)}
                  disabled={isUpdating}
                  style={{ fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
                >
                  {editingFaceId === faceItem.id ? 'Đang chỉnh sửa' : 'Chỉnh sửa'}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => handleDeleteFace(faceItem.id, faceItem.name)}
                  disabled={isUpdating}
                  style={{ color: '#ff4444', fontSize: '0.85rem', padding: '0.4rem 0.8rem' }}
                >
                  Xóa
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel panel--form">
        <header>
          <h2>Thêm khuôn mặt</h2>
          <p>Đăng ký khuôn mặt mới vào hệ thống.</p>
        </header>
        <form className="face-form" onSubmit={handleAddFace}>
          <div className="field">
            <label htmlFor="face-name">Họ tên</label>
            <input
              id="face-name"
              type="text"
              placeholder="Ví dụ: Lê Quốc Khánh"
              value={newFaceName}
              onChange={(event) => setNewFaceName(event.target.value)}
              disabled={isProcessing || isCapturing}
            />
          </div>

          <div className="field">
            <label htmlFor="face-role">Vai trò</label>
            <select
              id="face-role"
              value={newFaceRole}
              onChange={(event) => setNewFaceRole(event.target.value)}
              disabled={isProcessing || isCapturing}
            >
              <option value="Nhân viên">Nhân viên</option>
              <option value="Quản trị viên">Quản trị viên</option>
              <option value="Khách">Khách</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="face-note">Ghi chú</label>
            <textarea
              id="face-note"
              placeholder="Thông tin bổ sung (tuỳ chọn)"
              rows={3}
              value={newFaceNote}
              onChange={(event) => setNewFaceNote(event.target.value)}
              disabled={isProcessing || isCapturing}
            />
          </div>

          {isCapturing && (
            <div className="field">
              <div className="camera-view" style={{ position: 'relative', marginBottom: '1rem' }}>
                <video
                  ref={addFaceVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="camera-video"
                  style={{ width: '100%', maxWidth: '100%', borderRadius: '8px' }}
                />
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
                  }}
                >
                  {captureCountdown}
                </div>
              </div>
              <p style={{ textAlign: 'center', color: '#666' }}>
                Đang chụp ảnh... Vui lòng giữ khuôn mặt ổn định
              </p>
            </div>
          )}

          <button type="submit" className="secondary-button" disabled={isProcessing || isCapturing}>
            {isCapturing
              ? `Đang chụp ảnh... ${captureCountdown}s`
              : isProcessing
                ? 'Đang xử lý...'
                : 'Lưu khuôn mặt'}
          </button>

          {faceFeedback && <p className="feedback feedback--success">{faceFeedback}</p>}
        </form>
      </section>
    </div>
  )
}

export default FacesPage

