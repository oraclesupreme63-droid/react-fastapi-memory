import { useState } from 'react'
import { api } from '../api'
import { formatDate } from '../dates'
import { Icon } from '../icons'

const blankRoom = { name: '', description: '', capacity: 4, equipment: '', active: true }

export default function Admin({ rooms, reservations, refresh, notify }) {
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blankRoom)
  const [busy, setBusy] = useState(false)
  const [busyId, setBusyId] = useState(null)
  function edit(room) { setEditing(room?.id || 'new'); setForm(room ? { ...room, equipment: room.equipment.join(', ') } : blankRoom) }
  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      const payload = { ...form, capacity: Number(form.capacity), equipment: form.equipment.split(',').map(value => value.trim()).filter(Boolean) }
      await api(editing === 'new' ? '/rooms' : `/rooms/${editing}`, { method: editing === 'new' ? 'POST' : 'PUT', body: JSON.stringify(payload) })
      notify(editing === 'new' ? 'Sala creada.' : 'Sala actualizada.', 'success')
      setEditing(null)
      await refresh()
    } catch (err) { notify(err.message, 'error') }
    finally { setBusy(false) }
  }
  async function cancel(id) {
    if (!window.confirm('¿Cancelar esta reserva de otro usuario?')) return
    setBusyId(id)
    try { await api(`/reservations/${id}/cancel`, { method: 'POST' }); notify('Reserva cancelada.', 'success'); await refresh() }
    catch (err) { notify(err.message, 'error') }
    finally { setBusyId(null) }
  }
  const future = reservations.filter(item => item.status === 'active' && new Date(item.start_at) > new Date())
  return <><div className="page-heading"><div><span className="eyebrow">PANEL DE ADMINISTRACIÓN</span><h1>Espacios bajo control.</h1><p>Gestiona las salas y supervisa las próximas reservas.</p></div><button className="button primary" onClick={() => edit(null)}><Icon name="plus" size={18} /> Nueva sala</button></div><div className="stats-grid"><div className="stat"><span>Salas activas</span><strong>{rooms.filter(room => room.active).length}</strong><small>Listas para reservar</small></div><div className="stat"><span>Próximas reservas</span><strong>{future.length}</strong><small>En todos los espacios</small></div><div className="stat"><span>Capacidad total</span><strong>{rooms.filter(room => room.active).reduce((sum, room) => sum + room.capacity, 0)}</strong><small>Personas en salas activas</small></div></div><section className="panel"><div className="section-title-row"><div><h2>Administrar salas</h2><p>Actualiza la información o desactiva espacios.</p></div></div><div className="admin-table-wrap"><table><thead><tr><th>Sala</th><th>Capacidad</th><th>Estado</th><th></th></tr></thead><tbody>{rooms.map(room => <tr key={room.id}><td><strong>Sala {room.name}</strong><small>{room.description}</small></td><td>{room.capacity} personas</td><td><span className={`status-pill ${room.active ? 'confirmed' : 'cancelled'}`}>{room.active ? 'Activa' : 'Inactiva'}</span></td><td><button className="button subtle" onClick={() => edit(room)}><Icon name="edit" size={16} /> Editar</button></td></tr>)}</tbody></table></div></section><section className="panel"><div className="section-title-row"><div><h2>Próximas reservas</h2><p>Agenda de todas las salas</p></div></div>{future.length ? future.map(item => <div className="booking-row" key={item.id}><div className="booking-date"><strong>{formatDate(item.start_at, { day: '2-digit' })}</strong><span>{formatDate(item.start_at, { month: 'short' }).toUpperCase()}</span></div><div className="booking-details"><strong>Sala {item.room_name}</strong><span>{item.user_email} · {formatDate(item.start_at, { weekday: 'long', hour: '2-digit', minute: '2-digit' })}</span></div><button className="button subtle" disabled={busyId === item.id} onClick={() => cancel(item.id)}>Cancelar</button></div>) : <div className="empty-state small">No hay reservas futuras.</div>}</section>
  {editing && <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setEditing(null) }}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="room-form-title"><div className="modal-heading"><div><span className="eyebrow">ADMINISTRACIÓN</span><h2 id="room-form-title">{editing === 'new' ? 'Nueva sala' : 'Editar sala'}</h2></div><button className="icon-button" onClick={() => setEditing(null)} aria-label="Cerrar"><Icon name="close" /></button></div><form className="room-form" onSubmit={save}><label>Nombre<input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} required minLength={2} maxLength={80} placeholder="Ej. Horizonte" /></label><label>Descripción<textarea value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} maxLength={500} rows={3} placeholder="¿Qué hace especial a este espacio?" /></label><label>Capacidad<input type="number" min={1} max={1000} value={form.capacity} onChange={event => setForm({ ...form, capacity: event.target.value })} required /></label><label>Equipamiento <small>(separado por comas)</small><input value={form.equipment} onChange={event => setForm({ ...form, equipment: event.target.value })} placeholder="Pantalla, Pizarra, Videollamada" /></label><label className="checkbox-label"><input type="checkbox" checked={form.active} onChange={event => setForm({ ...form, active: event.target.checked })} /> Disponible para nuevas reservas</label><button className="button primary wide" disabled={busy}>{busy ? 'Guardando…' : 'Guardar sala'}</button></form></div></div>}</>
}
