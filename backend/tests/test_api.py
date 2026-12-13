from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from fastapi.testclient import TestClient

from main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("SALAFLOW_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("SALAFLOW_SEED_DEMO", "1")
    with TestClient(app) as test_client:
        yield test_client


def login(client, role="user"):
    email, password = (
        ("admin@demo.local", "Admin123!") if role == "admin"
        else ("usuario@demo.local", "Usuario123!")
    )
    response = client.post("/api/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200


def interval(hours=2, duration=1):
    start = datetime.now(timezone.utc).replace(microsecond=0) + timedelta(hours=hours)
    return {"room_id": 1, "start_at": start.isoformat(), "end_at": (start + timedelta(hours=duration)).isoformat()}


def test_auth_and_role_boundaries(client):
    assert client.get("/api/rooms").status_code == 200
    login(client)
    assert len(client.get("/api/rooms").json()) == 3
    assert client.post("/api/rooms", json={"name": "Nueva", "capacity": 4}).status_code == 403
    assert client.get("/api/reservations").status_code == 403
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    login(client, "admin")
    assert client.post("/api/rooms", json={"name": "Nueva", "capacity": 4}).status_code == 201


def test_registration_is_always_regular_user(client):
    response = client.post("/api/auth/register", json={"email": "nuevo@example.com", "password": "ClaveSegura123!"})
    assert response.status_code == 201
    assert response.json()["role"] == "user"
    assert client.get("/api/auth/me").json()["email"] == "nuevo@example.com"
    assert client.post("/api/auth/register", json={"email": "nuevo@example.com", "password": "ClaveSegura123!"}).status_code == 409


def test_conflict_back_to_back_and_cancel(client):
    login(client)
    first = interval()
    created = client.post("/api/reservations", json=first)
    assert created.status_code == 201
    overlap = {**first, "start_at": (datetime.fromisoformat(first["start_at"]) + timedelta(minutes=30)).isoformat()}
    assert client.post("/api/reservations", json=overlap).status_code == 409
    next_slot = {**first, "start_at": first["end_at"], "end_at": (datetime.fromisoformat(first["end_at"]) + timedelta(hours=1)).isoformat()}
    assert client.post("/api/reservations", json=next_slot).status_code == 201
    assert client.post(f"/api/reservations/{created.json()['id']}/cancel").status_code == 200
    assert client.post("/api/reservations", json=first).status_code == 201


def test_invalid_times_and_inactive_room(client):
    login(client)
    slot = interval()
    assert client.post("/api/reservations", json={**slot, "end_at": slot["start_at"]}).status_code == 422
    assert client.post("/api/reservations", json={**slot, "start_at": "2030-01-01T10:00:00", "end_at": "2030-01-01T11:00:00"}).status_code == 422
    login(client, "admin")
    room = client.put("/api/rooms/1", json={"name": "Norte", "description": "", "capacity": 10, "equipment": [], "active": False})
    assert room.status_code == 200
    assert client.post("/api/reservations", json=slot).status_code == 409


def test_other_user_cannot_cancel_but_admin_can(client):
    login(client)
    booking = client.post("/api/reservations", json=interval()).json()
    client.post("/api/auth/logout")
    client.post("/api/auth/register", json={"email": "otra@example.com", "password": "ClaveSegura123!"})
    assert client.post(f"/api/reservations/{booking['id']}/cancel").status_code == 403
    login(client, "admin")
    assert client.post(f"/api/reservations/{booking['id']}/cancel").status_code == 200


def test_concurrent_requests_only_create_one_booking(client):
    login(client)
    slot = interval()
    barrier = Barrier(2)

    def reserve():
        barrier.wait()
        return client.post("/api/reservations", json=slot).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(lambda _: reserve(), range(2)))
    assert sorted(statuses) == [201, 409]
    assert len(client.get("/api/reservations/mine").json()) == 1
