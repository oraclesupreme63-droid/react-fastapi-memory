<<<<<<< HEAD
# SalaFlow

Sistema de reservas de salas de reuniones construido con **React + Vite**, **FastAPI** y **SQLite**. La aplicación permite consultar disponibilidad, reservar espacios y administrar salas. Su regla principal se ejecuta en el servidor: **dos reservas activas de la misma sala no pueden solaparse**, incluso si llegan al mismo tiempo.

## Qué demuestra el proyecto

- Interfaz adaptable con React, JavaScript y CSS puro: catálogo con filtros, disponibilidad diaria, reserva, historial y panel de administración.
- API REST con validación, sesiones mediante cookies HTTP-only y permisos de usuario y administrador.
- Modelo relacional SQLite con persistencia, índices y transacciones `BEGIN IMMEDIATE` para proteger la comprobación de conflictos.
- Pruebas de autenticación, permisos, horarios, cancelaciones y solicitudes concurrentes, además de CI para backend y frontend.

```mermaid
flowchart LR
    A[React + Vite] -->|/api| B[FastAPI]
    B --> C[(SQLite en archivo)]
    B --> D[Sesiones y permisos]
    B --> E[Transacción de reservas]
```

## Funciones

| Usuario | Administrador |
| --- | --- |
| Registrarse e iniciar sesión | Iniciar sesión con cuenta de administrador |
| Explorar salas y filtrar por capacidad | Crear, editar y desactivar salas |
| Consultar la ocupación de un día | Consultar las próximas reservas de todas las salas |
| Reservar y cancelar sus propias reuniones futuras | Cancelar cualquier reserva futura |
| Consultar su historial | Ver métricas de salas y reservas |

Una reserva utiliza el intervalo **[inicio, fin)**: una reunión puede empezar justo cuando termina otra. Las cancelaciones permanecen en el historial y liberan el horario. Una sala desactivada conserva su historial, pero deja de aceptar reservas. Las fechas se almacenan en UTC y se muestran en la zona horaria del navegador.

## Ejecutar en local

Necesitas **Python 3.10 o superior** y **Node.js 20.19 o superior**. Abre dos terminales en la raíz del proyecto.

**Terminal 1 — API** (PowerShell):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

**Terminal 2 — interfaz**:

```powershell
cd frontend
npm install
npm run dev
```

Abre **http://localhost:5173**. La documentación interactiva de la API está en **http://127.0.0.1:8000/docs**. Vite envía las peticiones `/api` al backend.

En macOS o Linux, activa el entorno Python con `source .venv/bin/activate`.

La primera ejecución crea `backend/data/salaflow.db` y carga tres salas y dos cuentas de demostración. La base de datos está excluida de Git y conserva los datos entre reinicios.

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Usuario | `usuario@demo.local` | `Usuario123!` |
| Administrador | `admin@demo.local` | `Admin123!` |

Estas credenciales son **solo para la demo local**. Para reiniciar los datos, detén el backend y elimina `backend/data/salaflow.db`.

## API y regla de conflictos

| Grupo | Rutas principales |
| --- | --- |
| Autenticación | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Salas | `GET /api/rooms`, `POST /api/rooms`, `PUT /api/rooms/{id}`, `GET /api/rooms/{id}/reservations?from=...&to=...` |
| Reservas | `GET /api/reservations/mine`, `GET /api/reservations` (administrador), `POST /api/reservations`, `POST /api/reservations/{id}/cancel` |

Al crear una reserva, el backend abre una transacción de escritura, comprueba que la sala esté activa y busca una reserva activa con `existente.inicio < nuevo.fin` y `existente.fin > nuevo.inicio`. Si la encuentra, responde **HTTP 409**; si no, guarda la nueva reserva antes de cerrar la transacción. Así se evita que dos solicitudes simultáneas aprueben el mismo horario.

## Pruebas

```powershell
cd backend
pip install -r requirements-dev.txt
pytest -q
```

```powershell
cd frontend
npm test
npm run build
```

El workflow de GitHub Actions ejecuta estas comprobaciones en cada push y pull request. Las pruebas del backend usan una base SQLite temporal y verifican que dos solicitudes concurrentes al mismo horario producen una reserva y un conflicto.

## Configuración local

| Variable | Valor predeterminado | Uso |
| --- | --- | --- |
| `SALAFLOW_DB_PATH` | `backend/data/salaflow.db` | Ruta del archivo SQLite |
| `SALAFLOW_SEED_DEMO` | `1` | Cargar datos demo al iniciar; usa `0` para omitirlos |
| `SALAFLOW_ORIGINS` | Puertos locales `5173` y `8000` | Orígenes permitidos para peticiones de escritura desde el navegador |
| `SALAFLOW_SECURE_COOKIE` | `0` | Usa `1` cuando el sitio se sirva sobre HTTPS |

El proyecto está preparado como **demo local reproducible**. Las cuentas de ejemplo y el modo HTTP local no son una configuración de despliegue público.
=======
# react-fastapi-memory
A full-stack task management application built with React, FastAPI and in-memory SQLite.
>>>>>>> 75b2f01f6a27e926d5f848e31a5a9cae403f73a4
