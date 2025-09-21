import { io } from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:3001';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
  }

  connect() {
    if (!this.socket) {
      this.socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
      });

      this.socket.on('connect', () => {
        console.log('Connected to server');
        this.isConnected = true;
      });

      this.socket.on('disconnect', () => {
        console.log('Disconnected from server');
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error) => {
        console.error('Connection error:', error);
        this.isConnected = false;
      });
    }
    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
    }
  }

  // Join a route room to receive updates for specific route
  joinRoute(routeId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('join-route', routeId);
    }
  }

  // Leave a route room
  leaveRoute(routeId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('leave-route', routeId);
    }
  }

  // Listen for bus position updates
  onBusPositionUpdate(callback) {
    if (this.socket) {
      this.socket.on('bus-position-update', callback);
    }
  }

  // Remove bus position update listener
  offBusPositionUpdate(callback) {
    if (this.socket) {
      this.socket.off('bus-position-update', callback);
    }
  }

  // Listen for connection status changes
  onConnect(callback) {
    if (this.socket) {
      this.socket.on('connect', callback);
    }
  }

  onDisconnect(callback) {
    if (this.socket) {
      this.socket.on('disconnect', callback);
    }
  }
}

export default new SocketService();
