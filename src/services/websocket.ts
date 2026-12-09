/**
 * Pulse WebSocket Client
 * Real-time event communication for notifications, approval status updates, and roadside signal alerts
 */

type WebSocketEventHandler = (data: any) => void;

class PulseWebSocketClient {
  private socket: WebSocket | null = null;
  private role: string = 'guest';
  private accountId: string = '';
  private isConnecting: boolean = false;
  private reconnectTimer: any = null;
  private pingInterval: any = null;
  private listeners: Map<string, Set<WebSocketEventHandler>> = new Map();
  private connectionChangeListeners: Set<(connected: boolean) => void> = new Set();
  public isConnected: boolean = false;

  public connect(role: string, accountId: string) {
    this.role = role;
    this.accountId = accountId;

    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
      // Re-identify if role/account changed
      this.send({ type: 'IDENTIFY', role, accountId });
      return;
    }

    this.initSocket();
  }

  private getWsUrl(): string {
    const configuredWs = import.meta.env.VITE_WS_BASE_URL;
    if (configuredWs) {
      return `${configuredWs}?role=${encodeURIComponent(this.role)}&accountId=${encodeURIComponent(this.accountId)}`;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return `${protocol}//${host}/ws?role=${encodeURIComponent(this.role)}&accountId=${encodeURIComponent(this.accountId)}`;
  }

  private initSocket() {
    if (this.isConnecting) return;
    this.isConnecting = true;

    try {
      const url = this.getWsUrl();
      this.socket = new WebSocket(url);

      this.socket.onopen = () => {
        this.isConnected = true;
        this.isConnecting = false;
        this.notifyConnectionState(true);

        // Start ping loop
        clearInterval(this.pingInterval);
        this.pingInterval = setInterval(() => {
          if (this.socket?.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({ type: 'PING' }));
          }
        }, 20000);
      };

      this.socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          this.emit(payload.type, payload);
          this.emit('*', payload);
        } catch (e) {
          // ignore non-json
        }
      };

      this.socket.onclose = () => {
        this.cleanup();
        this.scheduleReconnect();
      };

      this.socket.onerror = () => {
        this.cleanup();
      };
    } catch (e) {
      this.cleanup();
      this.scheduleReconnect();
    }
  }

  private cleanup() {
    this.isConnected = false;
    this.isConnecting = false;
    clearInterval(this.pingInterval);
    this.notifyConnectionState(false);
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.isConnected && (this.role !== 'guest' || this.accountId)) {
        this.initSocket();
      }
    }, 3000);
  }

  public disconnect() {
    clearTimeout(this.reconnectTimer);
    clearInterval(this.pingInterval);
    this.reconnectTimer = null;
    this.role = 'guest';
    this.accountId = '';

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.cleanup();
  }

  public send(data: any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(data));
    }
  }

  public on(eventType: string, handler: WebSocketEventHandler): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, new Set());
    }
    this.listeners.get(eventType)!.add(handler);

    return () => {
      this.listeners.get(eventType)?.delete(handler);
    };
  }

  public onConnectionChange(handler: (connected: boolean) => void): () => void {
    this.connectionChangeListeners.add(handler);
    handler(this.isConnected);
    return () => {
      this.connectionChangeListeners.delete(handler);
    };
  }

  private emit(eventType: string, data: any) {
    this.listeners.get(eventType)?.forEach((handler) => {
      try {
        handler(data);
      } catch (err) {
        console.error('WebSocket handler error:', err);
      }
    });
  }

  private notifyConnectionState(connected: boolean) {
    this.connectionChangeListeners.forEach((handler) => {
      try {
        handler(connected);
      } catch (e) {
        // ignore
      }
    });
  }
}

export const pulseWs = new PulseWebSocketClient();
