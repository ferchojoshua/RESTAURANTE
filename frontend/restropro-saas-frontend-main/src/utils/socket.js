import io from 'socket.io-client';
import { VITE_BACKEND_SOCKET_IO } from '../config/config';

const socket = io(VITE_BACKEND_SOCKET_IO, {
  autoConnect: false, // Prevent automatic connection until explicit initialization
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000,
  rejectUnauthorized: false,
});

export const initSocket = () => {
  if (!socket.connected) {
    socket.connect();
  }
};

export const disconnectSocket = () => {
  if (socket.connected) {
    socket.disconnect();
  }
};

// Función para manejar reconexiones manuales
export const reconnectSocket = () => {
  disconnectSocket();
  setTimeout(() => {
    initSocket();
  }, 1000);
};

export default socket;
