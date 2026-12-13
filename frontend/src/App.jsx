import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { formatDate } from './dates'
import { Icon } from './icons'
import Brand from './components/Brand'
import Auth from './components/Auth'
import Sidebar from './components/Sidebar'
import Explore from './components/Explore'
import Bookings from './components/Bookings'
import Admin from './components/Admin'

export default function App() {
  const [user, setUser] = useState(null)
  const [guest, setGuest] = useState(false)
  const [checking, setChecking] = useState(true)
  const [tab, setTab] = useState('explore')
  const [rooms, setRooms] = useState([])
  const [bookings, setBookings] = useState([])
  const [allBookings, setAllBookings] = useState([])
  const [toast, setToast] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const notify = useCallback((message, type) => { setToast({ message, type }); window.setTimeout(() => setToast(null), 6000) }, [])
  const refresh = useCallback(async (currentUser = user) => {
    if (!currentUser) return
    try {
      const [roomData, bookingData, adminData] = await Promise.all([
        api(currentUser.role === 'admin' ? '/admin/rooms' : '/rooms'),
        currentUser.role === 'guest' ? Promise.resolve([]) : api('/reservations/mine'),
        currentUser.role === 'admin' ? api('/reservations') : Promise.resolve([]),
      ])
      setRooms(roomData); setBookings(bookingData); setAllBookings(adminData)
    } catch (err) { notify(err.message, 'error') }
  }, [user, notify])

  useEffect(() => { api('/auth/me').then(currentUser => { setUser(currentUser); refresh(currentUser) }).catch(() => {}).finally(() => setChecking(false)) }, [])
  async function logout() { if (user) await api('/auth/logout', { method: 'POST' }).catch(() => {}); setUser(null); setGuest(false); setRooms([]); setBookings([]); setAllBookings([]); setTab('explore') }
  function authenticated(currentUser) { setGuest(false); setUser(currentUser); refresh(currentUser) }
  function enterGuest() { setGuest(true); refresh({ role: 'guest' }) }

  if (checking) return <div className="loading-screen"><Brand /><span>Cargando tu espacio…</span></div>
  if (!user && !guest) return <Auth onAuth={authenticated} onGuest={enterGuest} />
  const displayUser = user || { email: 'visitante@salaflow.app', role: 'guest' }
  return <div className="app-shell"><Sidebar user={displayUser} tab={tab} setTab={setTab} logout={logout} open={menuOpen} setOpen={setMenuOpen} /><main className="main-area"><header className="topbar"><button className="icon-button mobile-only" aria-label="Abrir menú" onClick={() => setMenuOpen(true)}><Icon name="menu" /></button><div className="breadcrumb">Espacio de trabajo <Icon name="chevron" size={15} /> <strong>{tab === 'explore' ? 'Explorar salas' : tab === 'bookings' ? 'Mis reservas' : 'Administrar'}</strong></div><div className="topbar-right"><span>{formatDate(new Date(), { day: 'numeric', month: 'long', year: 'numeric' })}</span><span className="avatar small-avatar">{displayUser.email[0].toUpperCase()}</span></div></header><div className="content">{tab === 'explore' && <Explore rooms={rooms} refresh={refresh} notify={notify} guest={guest} onSignIn={logout} />}{tab === 'bookings' && <Bookings bookings={bookings} refresh={refresh} notify={notify} />}{tab === 'admin' && user?.role === 'admin' && <Admin rooms={rooms} reservations={allBookings} refresh={refresh} notify={notify} />}</div></main>{toast && <div className={`toast ${toast.type}`} role="status"><Icon name={toast.type === 'success' ? 'check' : 'close'} size={18} />{toast.message}<button onClick={() => setToast(null)} aria-label="Cerrar aviso"><Icon name="close" size={16} /></button></div>}</div>
}
