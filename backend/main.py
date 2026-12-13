"""SalaFlow API. All reservation writes use a SQLite write transaction."""

import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, closing
from datetime import datetime, timezone
from pathlib import Path

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Cookie, Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from db import connect, initialize

COOKIE_NAME = "salaflow_session"
SESSION_SECONDS = 7 * 24 * 60 * 60
password_hasher = PasswordHasher()


@asynccontextmanager
async def lifespan(_app):
    initialize()
    yield


app = FastAPI(title="SalaFlow API", lifespan=lifespan)


@app.middleware("http")
async def check_origin(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
        origin = request.headers.get("origin")
        allowed = os.environ.get(
            "SALAFLOW_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8000,http://127.0.0.1:8000"
        ).split(",")
        host = request.headers.get("host", "")
        scheme = request.headers.get("x-forwarded-proto", request.url.scheme)
        if host:
            allowed.append(f"{scheme}://{host}")
        if origin and origin not in allowed:
            return JSONResponse({"detail": "Origen no permitido"}, status_code=403)
    return await call_next(request)


class Credentials(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        value = value.strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value) or len(value) > 254:
            raise ValueError("Correo electrónico inválido")
        return value


class RoomInput(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=500)
    capacity: int = Field(gt=0, le=1000)
    equipment: list[str] = Field(default_factory=list, max_length=20)
    active: bool = True

    @field_validator("name", "description")
    @classmethod
    def strip_text(cls, value):
        return value.strip()

    @field_validator("equipment")
    @classmethod
    def clean_equipment(cls, value):
        cleaned = [item.strip() for item in value]
        if any(not item or len(item) > 50 for item in cleaned):
            raise ValueError("Cada equipo debe tener entre 1 y 50 caracteres")
        return cleaned


class ReservationInput(BaseModel):
    room_id: int
    start_at: datetime
    end_at: datetime


def now_timestamp():
    return int(time.time())


def utc_iso(timestamp):
    return datetime.fromtimestamp(timestamp, timezone.utc).isoformat().replace("+00:00", "Z")


def date_timestamp(value):
    if value.tzinfo is None or value.utcoffset() is None:
        raise HTTPException(422, "Las fechas deben incluir zona horaria")
    return int(value.timestamp())


def public_user(row):
    return {"id": row["id"], "email": row["email"], "role": row["role"]}


def room_dict(row):
    return {
        "id": row["id"],
        "name": row["name"],
        "description": row["description"],
        "capacity": row["capacity"],
        "equipment": json.loads(row["equipment"]),
        "active": bool(row["active"]),
    }


def reservation_dict(row):
    result = {
        "id": row["id"],
        "room_id": row["room_id"],
        "user_id": row["user_id"],
        "start_at": utc_iso(row["start_at"]),
        "end_at": utc_iso(row["end_at"]),
        "status": row["status"],
        "created_at": utc_iso(row["created_at"]),
        "cancelled_at": utc_iso(row["cancelled_at"]) if row["cancelled_at"] else None,
    }
    if "room_name" in row.keys():
        result["room_name"] = row["room_name"]
    if "user_email" in row.keys():
        result["user_email"] = row["user_email"]
    return result


def current_user(session_token: str | None = Cookie(default=None, alias=COOKIE_NAME)):
    if not session_token:
        raise HTTPException(401, "Inicia sesión para continuar")
    token_hash = hashlib.sha256(session_token.encode()).hexdigest()
    with closing(connect()) as connection:
        row = connection.execute(
            """SELECT users.id, users.email, users.role FROM sessions
               JOIN users ON users.id = sessions.user_id
               WHERE sessions.token_hash = ? AND sessions.expires_at > ?""",
            (token_hash, now_timestamp()),
        ).fetchone()
    if row is None:
        raise HTTPException(401, "Sesión inválida o vencida")
    return public_user(row)


def require_admin(user=Depends(current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Se requiere una cuenta de administrador")
    return user


def set_session(response: Response, user_id: int):
    token = secrets.token_urlsafe(32)
    with closing(connect()) as connection:
        connection.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
            (hashlib.sha256(token.encode()).hexdigest(), user_id, now_timestamp() + SESSION_SECONDS),
        )
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        samesite="strict",
        secure=os.environ.get("SALAFLOW_SECURE_COOKIE") == "1",
        path="/api",
    )


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/auth/register", status_code=201)
def register(credentials: Credentials, response: Response):
    with closing(connect()) as connection:
        try:
            cursor = connection.execute(
                "INSERT INTO users (email, password_hash, role, created_at) VALUES (?, ?, 'user', ?)",
                (credentials.email, password_hasher.hash(credentials.password), now_timestamp()),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "El correo ya está registrado") from None
        user_id = cursor.lastrowid
    set_session(response, user_id)
    return {"id": user_id, "email": credentials.email, "role": "user"}


@app.post("/api/auth/login")
def login(credentials: Credentials, response: Response):
    with closing(connect()) as connection:
        row = connection.execute(
            "SELECT * FROM users WHERE email = ?", (credentials.email,)
        ).fetchone()
    if row is None:
        raise HTTPException(401, "Credenciales incorrectas")
    try:
        password_hasher.verify(row["password_hash"], credentials.password)
    except VerifyMismatchError:
        raise HTTPException(401, "Credenciales incorrectas") from None
    set_session(response, row["id"])
    return public_user(row)


@app.post("/api/auth/logout", status_code=204)
def logout(response: Response, session_token: str | None = Cookie(default=None, alias=COOKIE_NAME)):
    if session_token:
        with closing(connect()) as connection:
            connection.execute(
                "DELETE FROM sessions WHERE token_hash = ?",
                (hashlib.sha256(session_token.encode()).hexdigest(),),
            )
    response.delete_cookie(COOKIE_NAME, path="/api")


@app.get("/api/auth/me")
def me(user=Depends(current_user)):
    return user


@app.get("/api/rooms")
def list_rooms():
    with closing(connect()) as connection:
        rows = connection.execute(
            "SELECT * FROM rooms WHERE active = 1 ORDER BY name"
        ).fetchall()
    return [room_dict(row) for row in rows]


@app.get("/api/admin/rooms")
def list_admin_rooms(_admin=Depends(require_admin)):
    with closing(connect()) as connection:
        rows = connection.execute("SELECT * FROM rooms ORDER BY name").fetchall()
    return [room_dict(row) for row in rows]


@app.post("/api/rooms", status_code=201)
def create_room(data: RoomInput, _admin=Depends(require_admin)):
    if not data.name:
        raise HTTPException(422, "El nombre es obligatorio")
    with closing(connect()) as connection:
        try:
            cursor = connection.execute(
                "INSERT INTO rooms (name, description, capacity, equipment, active) VALUES (?, ?, ?, ?, ?)",
                (data.name, data.description, data.capacity, json.dumps(data.equipment), int(data.active)),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Ya existe una sala con ese nombre") from None
        row = connection.execute("SELECT * FROM rooms WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return room_dict(row)


@app.put("/api/rooms/{room_id}")
def update_room(room_id: int, data: RoomInput, _admin=Depends(require_admin)):
    if not data.name:
        raise HTTPException(422, "El nombre es obligatorio")
    with closing(connect()) as connection:
        try:
            cursor = connection.execute(
                """UPDATE rooms SET name = ?, description = ?, capacity = ?, equipment = ?, active = ?
                   WHERE id = ?""",
                (data.name, data.description, data.capacity, json.dumps(data.equipment), int(data.active), room_id),
            )
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Ya existe una sala con ese nombre") from None
        if cursor.rowcount == 0:
            raise HTTPException(404, "Sala no encontrada")
        row = connection.execute("SELECT * FROM rooms WHERE id = ?", (room_id,)).fetchone()
    return room_dict(row)


@app.get("/api/rooms/{room_id}/reservations")
def room_reservations(
    room_id: int,
    from_at: datetime = Query(alias="from"),
    to_at: datetime = Query(alias="to"),
):
    start, end = date_timestamp(from_at), date_timestamp(to_at)
    if end <= start:
        raise HTTPException(422, "Intervalo inválido")
    with closing(connect()) as connection:
        if not connection.execute("SELECT 1 FROM rooms WHERE id = ?", (room_id,)).fetchone():
            raise HTTPException(404, "Sala no encontrada")
        rows = connection.execute(
            """SELECT * FROM reservations WHERE room_id = ? AND status = 'active'
               AND start_at < ? AND end_at > ? ORDER BY start_at""",
            (room_id, end, start),
        ).fetchall()
    return [reservation_dict(row) for row in rows]


@app.get("/api/reservations/mine")
def my_reservations(user=Depends(current_user)):
    with closing(connect()) as connection:
        rows = connection.execute(
            """SELECT reservations.*, rooms.name AS room_name FROM reservations
               JOIN rooms ON rooms.id = reservations.room_id
               WHERE user_id = ? ORDER BY start_at DESC""",
            (user["id"],),
        ).fetchall()
    return [reservation_dict(row) for row in rows]


@app.get("/api/reservations")
def all_reservations(_admin=Depends(require_admin)):
    with closing(connect()) as connection:
        rows = connection.execute(
            """SELECT reservations.*, rooms.name AS room_name, users.email AS user_email
               FROM reservations JOIN rooms ON rooms.id = reservations.room_id
               JOIN users ON users.id = reservations.user_id ORDER BY start_at DESC"""
        ).fetchall()
    return [reservation_dict(row) for row in rows]


@app.post("/api/reservations", status_code=201)
def create_reservation(data: ReservationInput, user=Depends(current_user)):
    start, end = date_timestamp(data.start_at), date_timestamp(data.end_at)
    if start <= now_timestamp() or end <= start:
        raise HTTPException(422, "El horario debe estar en el futuro y tener un fin posterior al inicio")
    with closing(connect()) as connection:
        try:
            connection.execute("BEGIN IMMEDIATE")
            room = connection.execute(
                "SELECT active FROM rooms WHERE id = ?", (data.room_id,)
            ).fetchone()
            if room is None:
                raise HTTPException(404, "Sala no encontrada")
            if not room["active"]:
                raise HTTPException(409, "La sala no acepta reservas")
            conflict = connection.execute(
                """SELECT 1 FROM reservations WHERE room_id = ? AND status = 'active'
                   AND start_at < ? AND end_at > ? LIMIT 1""",
                (data.room_id, end, start),
            ).fetchone()
            if conflict:
                raise HTTPException(409, "La sala ya está reservada en ese horario")
            cursor = connection.execute(
                """INSERT INTO reservations (room_id, user_id, start_at, end_at, created_at)
                   VALUES (?, ?, ?, ?, ?)""",
                (data.room_id, user["id"], start, end, now_timestamp()),
            )
            row = connection.execute(
                "SELECT * FROM reservations WHERE id = ?", (cursor.lastrowid,)
            ).fetchone()
            connection.execute("COMMIT")
        except Exception:
            if connection.in_transaction:
                connection.execute("ROLLBACK")
            raise
    return reservation_dict(row)


@app.post("/api/reservations/{reservation_id}/cancel")
def cancel_reservation(reservation_id: int, user=Depends(current_user)):
    with closing(connect()) as connection:
        try:
            connection.execute("BEGIN IMMEDIATE")
            row = connection.execute(
                "SELECT * FROM reservations WHERE id = ?", (reservation_id,)
            ).fetchone()
            if row is None:
                raise HTTPException(404, "Reserva no encontrada")
            if row["user_id"] != user["id"] and user["role"] != "admin":
                raise HTTPException(403, "No puedes cancelar esta reserva")
            if row["status"] != "active" or row["start_at"] <= now_timestamp():
                raise HTTPException(409, "Esta reserva ya no se puede cancelar")
            connection.execute(
                "UPDATE reservations SET status = 'cancelled', cancelled_at = ? WHERE id = ?",
                (now_timestamp(), reservation_id),
            )
            row = connection.execute(
                "SELECT * FROM reservations WHERE id = ?", (reservation_id,)
            ).fetchone()
            connection.execute("COMMIT")
        except Exception:
            if connection.in_transaction:
                connection.execute("ROLLBACK")
            raise
    return reservation_dict(row)


DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if DIST_DIR.is_dir():
    app.mount("/", StaticFiles(directory=DIST_DIR, html=True), name="frontend")
