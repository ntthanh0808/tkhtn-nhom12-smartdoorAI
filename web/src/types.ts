export type DoorStatus = 'Đang khoá' | 'Hoàn tất'

export type Door = {
  id: string
  name: string
  location: string
}

export type FaceProfile = {
  id: string
  name: string
  role: string
  note?: string
  createdAt: string
}

export type AccessLogEntry = {
  id: string
  time: string
  doorName: string
  faceName: string
  message: string
}

export type CameraMode = 'idle' | 'scanning' | 'success' | 'error'

