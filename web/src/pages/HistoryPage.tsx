import { useAppData } from '../context/AppDataContext'
import { toTimeLabel } from '../utils'

const HistoryPage = () => {
  const { accessLog } = useAppData()

  return (
    <div className="app__grid">
      <section className="panel panel--log">
        <header>
          <h2>Nhật ký truy cập</h2>
          <p className="panel__hint">Lưu lại các phiên mở cửa trong vòng 24 giờ gần nhất.</p>
        </header>

        {accessLog.length === 0 ? (
          <p className="empty-state">
            Chưa có phiên mở cửa nào. Hãy thử mở cửa bằng khuôn mặt đã đăng ký.
          </p>
        ) : (
          <ul className="log-list">
            {accessLog.map((entry) => (
              <li key={entry.id}>
                <div>
                  <p className="log-list__message">{entry.message}</p>
                  <p className="log-list__meta">
                    {entry.doorName} · {entry.faceName}
                  </p>
                </div>
                <span className="log-list__time">{toTimeLabel(entry.time)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default HistoryPage

