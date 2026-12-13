"""SQLite connection, schema and local demo data."""

import os
import sqlite3
from contextlib import closing
from pathlib import Path

from argon2 import PasswordHasher

ROOT = Path(__file__).resolve().parent
DEFAULT_DB = ROOT / "data" / "salaflow.db"


def db_path():
    return Path(os.environ.get("SALAFLOW_DB_PATH", DEFAULT_DB))


def connect():
    path = db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(path, timeout=10, isolation_level=None)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA busy_timeout = 10000")
    return connection


def initialize():
    with closing(connect()) as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('user', 'admin')),
                created_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                expires_at INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS rooms (
                id INTEGER PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                description TEXT NOT NULL DEFAULT '',
                capacity INTEGER NOT NULL CHECK (capacity > 0),
                equipment TEXT NOT NULL DEFAULT '[]',
                active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
            );
            CREATE TABLE IF NOT EXISTS reservations (
                id INTEGER PRIMARY KEY,
                room_id INTEGER NOT NULL REFERENCES rooms(id),
                user_id INTEGER NOT NULL REFERENCES users(id),
                start_at INTEGER NOT NULL,
                end_at INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
                created_at INTEGER NOT NULL,
                cancelled_at INTEGER,
                CHECK (end_at > start_at)
            );
            CREATE INDEX IF NOT EXISTS idx_reservation_overlap
                ON reservations (room_id, status, start_at, end_at);
            CREATE INDEX IF NOT EXISTS idx_reservation_user
                ON reservations (user_id, start_at);
            """
        )
        seed_rooms(connection)
        if os.environ.get("SALAFLOW_SEED_DEMO", "1") == "1":
            seed_demo_users(connection)


def seed_demo_users(connection):
    from time import time

    now = int(time())
    password_hasher = PasswordHasher()
    for email, password, role in (
        ("admin@demo.local", "Admin123!", "admin"),
        ("usuario@demo.local", "Usuario123!", "user"),
    ):
        if not connection.execute("SELECT 1 FROM users WHERE email = ?", (email,)).fetchone():
            connection.execute(
                "INSERT INTO users (email, password_hash, role, created_at) VALUES (?, ?, ?, ?)",
                (email, password_hasher.hash(password), role, now),
            )


def seed_rooms(connection):
    if connection.execute("SELECT 1 FROM rooms LIMIT 1").fetchone():
        return
    for name, description, capacity, equipment in (
        ("Norte", "Ideal para reuniones de equipo y talleres.", 10, '["Pantalla", "Pizarra", "Videollamada"]'),
        ("Sur", "Un espacio tranquilo para conversaciones breves.", 4, '["Pantalla", "Videollamada"]'),
        ("Terraza", "Luz natural para sesiones creativas.", 6, '["Pizarra"]'),
    ):
        connection.execute(
            "INSERT OR IGNORE INTO rooms (name, description, capacity, equipment) VALUES (?, ?, ?, ?)",
            (name, description, capacity, equipment),
        )
