import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import { dayBounds, formatDate, localDateString, localDateTime, timeOptions } from '../dates'
import { Icon } from '../icons'

function RoomCard({ room, selected, onSelect }) {
  return <button className={`room-card ${selected ? 'selected' : ''}`} onClick={onSelect}><div className={`room-image room-image-${room.id % 3}`}><div className="room-illustration"><span className="window" /><span className="table" /><span className="chair chair-one" /><span className="chair chair-two" /><span className="lamp" /></div><span className="room-available"><span />Disponible para reservar</span></div><div className="room-card-body"><div className="room-card-heading"><h3>Sala {room.name}</h3><span className="room-arrow"><Icon name="arrow" size={18} /></span></div><p>{room.description}</p><div className="room-meta"><span><Icon name="users" size={16} /> Hasta {room.capacity} personas</span><span><Icon name="screen" size={16} /> {room.equipment[0] || 'Espacio flexible'}</span></div></div></button>
}

function Timeline({ bookings, date }) {
  const hours = Array.from({ length: 13 }, (_, index) => index + 8)
  const day = new Date(`${date}T00:00:00`)
  const sameDay = value => localDateString(new Date(value)) === localDateString(day)
  return <div className="timeline"><div className="timeline-hours">{hours.map(hour => <span key={hour}>{String(hour).padStart(2, '0')}:00</span>)}</div><div className="timeline-track"><div className="timeline-grid">{hours.slice(0, -1).map(hour => <span key={hour} />)}</div>{bookings.map(booking => {
    const startDate = new Date(booking.start_at)
    const endDate = new Date(booking.end_at)
    const startMinutes = sameDay(booking.start_at) ? startDate.getHours() * 60 + startDate.getMinutes() : 0
    const endMinutes = sameDay(booking.end_at) ? endDate.getHours() * 60 + endDate.getMinutes() : 24 * 60
    const left = Math.max(0, ((startMinutes - 480) / 720) * 100)
    const right = Math.min(100, ((endMinutes - 480) / 720) * 100)
    return right > left && <div key={booking.id} className="timeline-booking" style={{ left: `${left}%`, width: `${right - left}%` }} title={`${formatDate(booking.start_at, { hour: '2-digit', minute: '2-digit' })} – ${formatDate(booking.end_at, { hour: '2-digit', minute: '2-digit' })}`}>Ocupado</div>
  })}</div></div>
}

export default function Explore({ rooms, refresh, notify, guest, onSignIn }) {
  const activeRooms = rooms.filter(room => room.active)
  const [search, setSearch] = useState('')
  const [capacity, setCapacity] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [date, setDate] = useState(localDateString())
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('10:00')
  const [bookings, setBookings] = useState([])
  const [availabilityError, setAvailabilityError] = useState('')
  const [busy, setBusy] = useState(false)
  const filtered = activeRooms.filter(room => `${room.name} ${room.description} ${room.equipment.join(' ')}`.toLowerCase().includes(search.toLowerCase()) && room.capacity >= capacity)
  const selected = filtered.find(room => room.id === selectedId) || filtered[0] || null
  const bounds = useMemo(() => dayBounds(date), [date])

  const loadAvailability = useCallback(async () => {
    if (!selected) { setBookings([]); return }
    try {
      const params = new URLSearchParams(bounds)
      setBookings(await api(`/rooms/${selected.id}/reservations?${params}`))
      setAvailabilityError('')
    } catch (err) { setBookings([]); setAvailabilityError(err.message) }
  }, [selected?.id, bounds.from, bounds.to])
  useEffect(() => { loadAvailability() }, [loadAvailability])

  async function reserve(event) {
    event.preventDefault()
    if (!selected) return
    if (endTime <= startTime) { notify('La hora de fin debe ser posterior a la de inicio.', 'error'); return }
    setBusy(true)
    try {
      await api('/reservations', { method: 'POST', body: JSON.stringify({ room_id: selected.id, start_at: localDateTime(date, startTime), end_at: localDateTime(date, endTime) }) })
      notify('¡Reserva confirmada! Ya aparece en tus reservas.', 'success')
      await loadAvailability()
      await refresh()
    } catch (err) {
      notify(err.message, 'error')
      await loadAvailability()
    } finally { setBusy(false) }
  }

  return <><div className="page-heading"><div><span className="eyebrow">ENCUENTRA TU ESPACIO</span><h1>Un buen lugar para reunirse.</h1><p>Descubre espacios que hacen que cada reunión valga la pena.</p></div><div className="heading-decoration"><span /><span /><span /></div></div>
    <div className="section-title-row"><div><h2>Explorar salas</h2><p>{filtered.length} {filtered.length === 1 ? 'espacio disponible' : 'espacios disponibles'} para tu próxima idea</p></div><div className="filters"><label className="search-box"><Icon name="search" size={18} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar espacios" aria-label="Buscar espacios" /></label><select aria-label="Filtrar por capacidad" value={capacity} onChange={event => setCapacity(Number(event.target.value))}><option value={0}>Cualquier capacidad</option><option value={4}>4+ personas</option><option value={6}>6+ personas</option><option value={10}>10+ personas</option></select></div></div>
    {filtered.length ? <div className="rooms-grid">{filtered.map(room => <RoomCard key={room.id} room={room} selected={selected?.id === room.id} onSelect={() => setSelectedId(room.id)} />)}</div> : <div className="empty-state">No encontramos salas con esos filtros.</div>}
    {selected && <section className="booking-section"><div className="booking-section-header"><div><span className="eyebrow">PLANEA TU REUNIÓN</span><h2>Reserva Sala {selected.name}</h2><p>Elige una fecha y un horario disponible.</p></div><span className="booking-section-icon"><Icon name="calendar" size={26} /></span></div><div className="booking-content"><div className="availability"><div className="field-row"><label>Fecha de la reunión<input type="date" value={date} min={localDateString()} onChange={event => { if (event.target.value) setDate(event.target.value) }} /></label><div className="availability-key"><span />Ocupado</div></div><h3>Disponibilidad del día</h3><Timeline bookings={bookings} date={date} />{availabilityError && <div className="alert error" role="alert">{availabilityError}</div>}<p className="availability-hint">Las reservas consecutivas están permitidas. Los horarios se muestran en tu zona local.</p></div>{guest ? <div className="booking-form guest-cta"><div className="booking-form-heading"><Icon name="clock" size={20} /><strong>¿Listo para reservar?</strong></div><p>Explora los espacios sin cuenta. Para confirmar un horario, crea una cuenta o inicia sesión.</p><button className="button primary wide" onClick={onSignIn}>Iniciar sesión <Icon name="arrow" size={18} /></button></div> : <form className="booking-form" onSubmit={reserve}><div className="booking-form-heading"><Icon name="clock" size={20} /><strong>Selecciona tu horario</strong></div><div className="time-fields"><label>Desde<select value={startTime} onChange={event => setStartTime(event.target.value)}>{timeOptions().slice(0, -1).map(time => <option key={time}>{time}</option>)}</select></label><label>Hasta<select value={endTime} onChange={event => setEndTime(event.target.value)}>{timeOptions().slice(1).map(time => <option key={time}>{time}</option>)}</select></label></div><button className="button primary wide" disabled={busy}>{busy ? 'Reservando…' : 'Confirmar reserva'} <Icon name="arrow" size={18} /></button><small>Si alguien reservó antes ese horario, te avisaremos para que elijas otro.</small></form>}</div></section>}
  </>
}
