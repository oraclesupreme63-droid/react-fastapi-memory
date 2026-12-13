import { useState } from 'react'
import { api } from '../api'
import { formatDate } from '../dates'

export default function Bookings({ bookings, refresh, notify }) {
  const [busyId, setBusyId] = useState(null)
  const active = bookings.filter(item => item.status === 'active' && new Date(item.start_at) > new Date())
  const history = bookings.filter(item => !active.includes(item))
  async function cancel(id) {
    if (!window.confirm('¿Cancelar esta reserva?')) return
    setBusyId(id)
    try { await api(`/reservations/${id}/cancel`, { method: 'POST' }); notify('Reserva cancelada.', 'success'); await refresh() }
    catch (err) { notify(err.message, 'error') }
    finally { setBusyId(null) }
  }
  const row = item => <div className="booking-row" key={item.id}><div className="booking-date"><strong>{formatDate(item.start_at, { day: '2-digit' })}</strong><span>{formatDate(item.start_at, { month: 'short' }).toUpperCase()}</span></div><div className="booking-details"><strong>Sala {item.room_name}</strong><span>{formatDate(item.start_at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })} – {formatDate(item.end_at, { hour: '2-digit', minute: '2-digit' })}</span></div><span className={`status-pill ${item.status === 'active' ? 'confirmed' : 'cancelled'}`}>{item.status === 'active' ? 'Confirmada' : 'Cancelada'}</span>{active.includes(item) && <button className="button subtle" disabled={busyId === item.id} onClick={() => cancel(item.id)}>Cancelar</button>}</div>
  return <><div className="page-heading"><div><span className="eyebrow">TU AGENDA</span><h1>Tus próximas reuniones.</h1><p>Todo lo que reservaste, en un solo lugar.</p></div></div><section className="panel"><div className="section-title-row"><div><h2>Próximas reservas</h2><p>{active.length} {active.length === 1 ? 'reunión programada' : 'reuniones programadas'}</p></div></div>{active.length ? active.map(row) : <div className="empty-state">Aún no tienes reservas futuras. Explora las salas y planea tu próxima reunión.</div>}</section><section className="panel history-panel"><div className="section-title-row"><div><h2>Historial</h2><p>Reservas pasadas y canceladas</p></div></div>{history.length ? history.map(row) : <div className="empty-state small">Tu historial aparecerá aquí.</div>}</section></>
}
