import React, { createContext, useState, useEffect, useCallback } from 'react';
import socket, { initSocket, disconnectSocket } from '../utils/socket';
import { getUserDetailsInLocalStorage } from '../helpers/UserDetails';

const SocketContext = createContext(null);

const SocketProvider = ({ children }) => {
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  
  // Función para autenticar el socket
  const authenticateSocket = useCallback(() => {
    const user = getUserDetailsInLocalStorage();
    if (user) {
      socket.emit("authenticate", user.tenant_id);
    }
  }, []);

  useEffect(() => {
    initSocket();

    socket.on('connect', () => {
      setConnectionError(null);
      setIsSocketConnected(true);
      authenticateSocket();
    });
    
    socket.on('disconnect', () => {
      setIsSocketConnected(false);
    });
    
    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      setConnectionError(error.message);
      setIsSocketConnected(false);
    });

    // Cleanup function to disconnect on unmount
    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      disconnectSocket();
    };
  }, [authenticateSocket]);

  return (
    <SocketContext.Provider value={{
      socket,
      isSocketConnected,
      connectionError,
      reconnect: () => {
        disconnectSocket();
        setTimeout(() => {
          initSocket();
        }, 1000);
      }
    }}>
      {children}
    </SocketContext.Provider>
  );
};

export { SocketContext, SocketProvider };
