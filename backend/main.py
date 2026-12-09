"""
Pulse Central FastAPI Application
High-performance asynchronous emergency dispatch server with WebSockets
"""

import os
from typing import Dict, Set
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query, status
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from database import engine, Base

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables on startup (empty as per Section 1)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(
    title="Pulse Emergency Dispatch API",
    description="Central coordination platform for ambulance drivers, hospitals, and traffic signal administrators.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS Middleware
allowed_origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if "*" in allowed_origins else allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket Connection Manager for Account-Specific Isolation (Section 18)
class ConnectionManager:
    def __init__(self):
        # hospital_id -> set of active WebSockets
        self.hospital_connections: Dict[str, Set[WebSocket]] = {}
        # driver_id -> set of active WebSockets
        self.driver_connections: Dict[str, Set[WebSocket]] = {}
        # admin connections
        self.admin_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket, role: str, account_id: str):
        await websocket.accept()
        if role == "hospital" and account_id:
            if account_id not in self.hospital_connections:
                self.hospital_connections[account_id] = set()
            self.hospital_connections[account_id].add(websocket)
        elif role == "driver" and account_id:
            if account_id not in self.driver_connections:
                self.driver_connections[account_id] = set()
            self.driver_connections[account_id].add(websocket)
        elif role == "admin":
            self.admin_connections.add(websocket)

    def disconnect(self, websocket: WebSocket, role: str, account_id: str):
        if role == "hospital" and account_id in self.hospital_connections:
            self.hospital_connections[account_id].discard(websocket)
        elif role == "driver" and account_id in self.driver_connections:
            self.driver_connections[account_id].discard(websocket)
        elif role == "admin":
            self.admin_connections.discard(websocket)

    async def send_to_hospital(self, hospital_id: str, message: dict):
        if hospital_id in self.hospital_connections:
            dead_sockets = set()
            for ws in self.hospital_connections[hospital_id]:
                try:
                    await ws.send_json(message)
                except Exception:
                    dead_sockets.add(ws)
            for dead in dead_sockets:
                self.hospital_connections[hospital_id].discard(dead)

    async def send_to_driver(self, driver_id: str, message: dict):
        if driver_id in self.driver_connections:
            dead_sockets = set()
            for ws in self.driver_connections[driver_id]:
                try:
                    await ws.send_json(message)
                except Exception:
                    dead_sockets.add(ws)
            for dead in dead_sockets:
                self.driver_connections[driver_id].discard(dead)

    async def broadcast_to_admins(self, message: dict):
        dead_sockets = set()
        for ws in self.admin_connections:
            try:
                await ws.send_json(message)
            except Exception:
                dead_sockets.add(ws)
        for dead in dead_sockets:
            self.admin_connections.discard(dead)

manager = ConnectionManager()

@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    role: str = Query("guest"),
    accountId: str = Query(""),
):
    await manager.connect(websocket, role, accountId)
    try:
        # Welcome message
        await websocket.send_json({
            "type": "CONNECTED",
            "role": role,
            "accountId": accountId,
            "message": "Authorized WebSocket connection established to Pulse central dispatcher.",
        })
        while True:
            data = await websocket.receive_json()
            if data.get("type") == "PING":
                await websocket.send_json({"type": "PONG"})
    except WebSocketDisconnect:
        manager.disconnect(websocket, role, accountId)

@app.get("/api/health")
async def health_check():
    return {
        "status": "online",
        "product": "Pulse",
        "mode": "fastapi-backend",
        "version": "1.0.0",
        "dbType": "postgresql",
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
