import { useState } from 'react'
import { api } from '../api'
import { Icon } from '../icons'
import Brand from './Brand'

export default function Auth({ onAuth, onGuest }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await api(`/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST', body: JSON.stringify({ email, password }),
      })
      onAuth(user)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function fillDemo(role) {
    setMode('login')
    setEmail(role === 'admin' ? 'admin@demo.local' : 'usuario@demo.local')
    setPassword(role === 'admin' ? 'Admin123!' : 'Usuario123!')
    setError('')
  }

  return <div className="auth-page">
    <div className="auth-art">
      <Brand />
      <div className="auth-art-content"><span className="eyebrow light">ESPACIOS QUE INSPIRAN</span><h1>Las mejores ideas necesitan un lugar.</h1><p>Encuentra el espacio perfecto, consulta su disponibilidad y resérvalo en segundos.</p><div className="art-card"><span className="art-card-icon"><Icon name="calendar" size={24} /></span><div><strong>Tu próxima reunión empieza aquí</strong><span>Más claridad. Menos coordinación.</span></div><span className="art-card-check"><Icon name="check" size={17} /></span></div></div>
      <div className="auth-art-footer">Organiza mejor tu tiempo, comparte mejores ideas.</div>
    </div>
    <main className="auth-panel"><div className="auth-mobile-brand"><Brand /></div><div className="auth-form-wrap"><div className="auth-overline">BIENVENIDO A SALAFLOW</div><h2>{mode === 'login' ? 'Qué bueno verte de nuevo' : 'Crea tu cuenta'}</h2><p className="muted">{mode === 'login' ? 'Ingresa para encontrar tu próximo espacio.' : 'Empieza a reservar salas para tu equipo.'}</p>
      <form onSubmit={submit} className="auth-form"><label>Correo electrónico<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="tu@empresa.com" required autoComplete="email" /></label><label>Contraseña<input type="password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Mínimo 8 caracteres" required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>{error && <div className="alert error" role="alert">{error}</div>}<button className="button primary wide" disabled={busy}>{busy ? 'Un momento…' : mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta'} <Icon name="arrow" size={18} /></button></form>
      <p className="switch-auth">{mode === 'login' ? '¿Aún no tienes cuenta?' : '¿Ya tienes cuenta?'} <button className="text-button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>{mode === 'login' ? 'Regístrate' : 'Inicia sesión'}</button></p>
      <button className="button subtle wide" onClick={onGuest}>Explorar salas sin cuenta <Icon name="arrow" size={18} /></button>
      {import.meta.env.VITE_DEMO_ACCOUNTS !== '0' && <div className="demo-access"><span>ACCESO DE DEMOSTRACIÓN LOCAL</span><div><button onClick={() => fillDemo('user')}>Entrar como usuario <Icon name="chevron" size={16} /></button><button onClick={() => fillDemo('admin')}>Entrar como administrador <Icon name="chevron" size={16} /></button></div></div>}
    </div></main>
  </div>
}
