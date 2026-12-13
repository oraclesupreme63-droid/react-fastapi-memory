export function localDateString(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function dayBounds(dateString) {
  const start = new Date(`${dateString}T00:00:00`)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

export function localDateTime(dateString, time) {
  return new Date(`${dateString}T${time}:00`).toISOString()
}

export function formatDate(value, options = {}) {
  return new Intl.DateTimeFormat('es-MX', options).format(new Date(value))
}

export function timeOptions() {
  const options = []
  for (let minutes = 8 * 60; minutes <= 20 * 60; minutes += 30) {
    options.push(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`)
  }
  return options
}
