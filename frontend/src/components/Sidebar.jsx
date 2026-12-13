import { Icon } from '../icons'
import Brand from './Brand'

const tabs = [
  { id: 'explore', label: 'Explorar salas', icon: 'grid' },
  { id: 'bookings', label: 'Mis reservas', icon: 'calendar' },
]

export default function Sidebar({ user, tab, setTab, logout, open, setOpen }) {
  const allTabs = user.role === 'guest' ? tabs.slice(0, 1) : user.role === 'admin' ? [...tabs, { id: 'admin', label: 'Administrar', icon: 'settings' }] : tabs
  return <><div className={`sidebar-shade ${open ? 'show' : ''}`} onClick={() => setOpen(false)} /><aside className={`sidebar ${open ? 'open' : ''}`}><div className="sidebar-top"><Brand /><button className="icon-button mobile-only" aria-label="Cerrar menú" onClick={() => setOpen(false)}><Icon name="close" /></button></div><div className="workspace-label">ESPACIO DE TRABAJO</div><nav className="nav-list" aria-label="Navegación principal">{allTabs.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? 'active' : ''}`} onClick={() => { setTab(item.id); setOpen(false) }}><Icon name={item.icon} size={20} />{item.label}{tab === item.id && <span className="nav-dot" />}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-help"><span className="help-icon"><Icon name="calendar" /></span><strong>Reúnete mejor.</strong><p>Reserva el espacio adecuado para cada conversación.</p></div><div className="sidebar-user"><span className="avatar">{user.email[0].toUpperCase()}</span><div><strong>{user.role === 'admin' ? 'Administrador' : user.role === 'guest' ? 'Visitante' : 'Mi espacio'}</strong><small>{user.role === 'guest' ? 'Vista previa' : user.email}</small></div><button className="icon-button" onClick={logout} title={user.role === 'guest' ? 'Salir de vista previa' : 'Cerrar sesión'} aria-label={user.role === 'guest' ? 'Salir de vista previa' : 'Cerrar sesión'}><Icon name="logout" size={19} /></button></div></div></aside></>
}
