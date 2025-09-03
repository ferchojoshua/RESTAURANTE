import React from 'react';
import { IconAlertCircle, IconCheck, IconX } from '@tabler/icons-react';
import { iconStroke } from '../config/config';

export default function APIStatus({ isConnected, message }) {
  if (isConnected === null) return null;

  return (
    <div className={`mb-4 p-3 rounded-lg border ${
      isConnected 
        ? 'bg-green-50 border-green-200 text-green-800' 
        : 'bg-yellow-50 border-yellow-200 text-yellow-800'
    }`}>
      <div className="flex items-center gap-2">
        {isConnected ? (
          <IconCheck size={20} stroke={iconStroke} className="text-green-600" />
        ) : (
          <IconAlertCircle size={20} stroke={iconStroke} className="text-yellow-600" />
        )}
        <p className="text-sm font-medium">
          {isConnected ? 'API Conectada' : 'API No Disponible'}
        </p>
      </div>
      {message && (
        <p className="text-xs mt-1 opacity-80">{message}</p>
      )}
      {!isConnected && (
        <p className="text-xs mt-1 opacity-80">
          Los endpoints de caja están en desarrollo. La funcionalidad estará disponible cuando se despliegue el backend actualizado.
        </p>
      )}
    </div>
  );
}
