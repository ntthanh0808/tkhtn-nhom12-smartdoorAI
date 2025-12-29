import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAppData } from '../context/AppDataContext'
import { useNavigate } from 'react-router-dom'

const LoginPage = () => {
  const { login } = useAppData()
  const navigate = useNavigate()
  
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setIsProcessing(true)

    // Giả lập độ trễ mạng một chút cho mượt mà
    await new Promise(resolve => setTimeout(resolve, 500))

    const success = login(username, password)
    
    if (success) {
      navigate('/faces') // Chuyển hướng vào trang quản lý sau khi đăng nhập
    } else {
      setError('Tài khoản hoặc mật khẩu không chính xác.')
      setIsProcessing(false)
    }
  }

  return (
    <div className="app__grid" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
      <section className="panel panel--form" style={{ width: '100%', maxWidth: '400px' }}>
        <header>
          <h2>Đăng nhập quản trị</h2>
          <p>Vui lòng đăng nhập để truy cập đầy đủ tính năng.</p>
        </header>

        <form className="face-form" onSubmit={handleLogin}>
          <div className="field">
            <label htmlFor="username">Tài khoản</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isProcessing}
              placeholder="Nhập tài khoản admin"
            />
          </div>

          <div className="field">
            <label htmlFor="password">Mật khẩu</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isProcessing}
              placeholder="Nhập mật khẩu"
            />
          </div>

          <button type="submit" className="secondary-button" disabled={isProcessing || !username || !password} style={{ marginLeft: 'center', display: 'block' }}>
            {isProcessing ? 'Đang kiểm tra...' : 'Đăng nhập'}
          </button>

          {error && <p className="feedback" style={{ color: 'var(--error-color, #ef4444)' }}>{error}</p>}
        </form>
      </section>
    </div>
  )
}

export default LoginPage