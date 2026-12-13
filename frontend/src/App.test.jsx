import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from './App'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('permite entrar a la demo y muestra las salas recibidas de la API', async () => {
  const fetchMock = vi.fn(async (url) => {
    const path = String(url)
    if (path.endsWith('/auth/me')) return { ok: false, json: async () => ({ detail: 'No autorizado' }) }
    if (path.endsWith('/auth/login')) return { ok: true, status: 200, json: async () => ({ id: 1, email: 'usuario@demo.local', role: 'user' }) }
    if (path.endsWith('/rooms')) return { ok: true, status: 200, json: async () => [{ id: 1, name: 'Norte', description: 'Sala de prueba', capacity: 8, equipment: ['Pantalla'], active: true }] }
    return { ok: true, status: 200, json: async () => [] }
  })
  vi.stubGlobal('fetch', fetchMock)
  render(<App />)
  fireEvent.click(await screen.findByText(/Entrar como usuario/))
  fireEvent.click(screen.getByRole('button', { name: /Iniciar sesión/ }))
  expect(await screen.findByText('Sala Norte')).toBeTruthy()
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/rooms', expect.any(Object)))
})
