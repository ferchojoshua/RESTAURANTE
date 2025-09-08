# Guía del Interceptor de Axios con Autenticación Automática

## 📋 Resumen

Se ha implementado un sistema de interceptor de Axios que automáticamente:
- ✅ Extrae el token de autenticación de las cookies
- ✅ Agrega el token como Bearer token a todas las peticiones
- ✅ Maneja errores de forma centralizada
- ✅ Incluye configuración automática de idioma y credenciales

## 🚀 Uso Rápido

### Opción 1: Usar el Servicio API (Recomendado)

```javascript
import apiService from '../services/apiService';

// Obtener configuraciones
const settings = await apiService.getSettings('es');

// Obtener órdenes
const orders = await apiService.getOrders();

// Crear nueva orden
const newOrder = await apiService.initOrder();

// Petición personalizada
const data = await apiService.get('/api/v1/custom-endpoint');
```

### Opción 2: Usar ApiClient Directamente

```javascript
import apiClient from '../helpers/ApiClient';

// El token se agrega automáticamente
const response = await apiClient.get('/api/v1/settings/store-setting?lang=es');
console.log(response.data);
```

## 📁 Archivos Modificados/Creados

### 1. `src/helpers/ApiClient.js` (Modificado)
- ✅ Agregada función `getAccessTokenFromCookies()`
- ✅ Interceptor de request actualizado para incluir Bearer token
- ✅ Mantiene funcionalidad existente (lang, withCredentials, manejo de errores)

### 2. `src/services/apiService.js` (Nuevo)
- ✅ Servicio API centralizado con métodos HTTP básicos
- ✅ Manejo de errores específicos por código de estado
- ✅ Métodos predefinidos para endpoints comunes
- ✅ Singleton pattern para uso consistente

### 3. `src/examples/apiUsageExample.js` (Nuevo)
- ✅ Ejemplos completos de uso
- ✅ Casos de uso comunes
- ✅ Ejemplo de componente React
- ✅ Manejo de errores específicos

### 4. `src/tests/apiInterceptorTest.js` (Nuevo)
- ✅ Tests automatizados del interceptor
- ✅ Verificación de funcionalidad
- ✅ Herramientas de debugging

## 🔧 Cómo Funciona

### 1. Extracción del Token
```javascript
const getAccessTokenFromCookies = () => {
  const cookies = document.cookie.split(';');
  for (let cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'accessToken') {
      return value;
    }
  }
  return null;
};
```

### 2. Interceptor de Request
```javascript
apiClient.interceptors.request.use((config) => {
  // Agregar idioma
  const lang = getLanguage();
  if (lang) {
    const separator = config.url.includes('?') ? '&' : '?';
    config.url = `${config.url}${separator}lang=${lang}`;
  }

  // Agregar token de autorización
  const accessToken = getAccessTokenFromCookies();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }

  config.withCredentials = true;
  return config;
});
```

## 🎯 Métodos Disponibles en ApiService

### Métodos HTTP Básicos
- `get(url, config)` - GET request
- `post(url, data, config)` - POST request
- `put(url, data, config)` - PUT request
- `delete(url, config)` - DELETE request
- `patch(url, data, config)` - PATCH request

### Métodos Específicos
- `getSettings(lang)` - Obtener configuraciones de tienda
- `getOrders()` - Obtener órdenes
- `initOrder()` - Inicializar nueva orden
- `getPrinterStations()` - Obtener estaciones de impresora
- `getDashboard()` - Obtener datos del dashboard
- `refreshToken()` - Renovar token de acceso
- `checkAuthStatus()` - Verificar estado de autenticación

## 🛠️ Testing

### Ejecutar Tests Automatizados
```javascript
import { runAllTests } from '../tests/apiInterceptorTest';

// En la consola del navegador
runAllTests();
```

### Test Manual
1. Abre DevTools → Network
2. Ejecuta: `apiService.getSettings()`
3. Verifica que la petición incluye:
   - Header `Authorization: Bearer [token]`
   - Parámetro `lang=es`
   - `withCredentials: true`

## 🚨 Manejo de Errores

El sistema maneja automáticamente:

- **401 Unauthorized**: Token inválido o expirado
- **403 Forbidden**: Sin permisos suficientes
- **404 Not Found**: Recurso no encontrado
- **422 Unprocessable Entity**: Error de validación
- **500 Internal Server Error**: Error del servidor

```javascript
try {
  const data = await apiService.getOrders();
} catch (error) {
  // Error ya loggeado automáticamente
  // Agregar lógica específica si es necesario
  if (error.response?.status === 401) {
    // Redirigir al login
  }
}
```

## 🔄 Migración de Código Existente

### Antes (Código Antiguo)
```javascript
import axios from 'axios';

const token = localStorage.getItem('accessToken');
const response = await axios.get('/api/v1/orders', {
  headers: {
    Authorization: `Bearer ${token}`
  },
  withCredentials: true
});
```

### Después (Nuevo Sistema)
```javascript
import apiService from '../services/apiService';

// Opción 1: Método específico
const orders = await apiService.getOrders();

// Opción 2: Método genérico
const orders = await apiService.get('/api/v1/orders');
```

## ✅ Ventajas del Nuevo Sistema

1. **Automático**: No necesitas manejar tokens manualmente
2. **Consistente**: Todas las peticiones usan la misma configuración
3. **Centralizado**: Manejo de errores en un solo lugar
4. **Mantenible**: Código más limpio y fácil de mantener
5. **Seguro**: Extrae tokens de cookies (más seguro que localStorage)
6. **Flexible**: Funciona con cualquier endpoint
7. **Compatible**: Mantiene toda la funcionalidad existente

## 🔮 Próximos Pasos

- [ ] Implementar renovación automática de tokens
- [ ] Migrar llamadas existentes al nuevo servicio
- [ ] Agregar más métodos específicos según necesidades
- [ ] Implementar cache de respuestas (opcional)

## 📞 Soporte

Si encuentras algún problema:
1. Verifica que las cookies contienen `accessToken`
2. Ejecuta los tests automatizados
3. Revisa la consola del navegador para errores
4. Verifica la pestaña Network en DevTools

---

**¡El interceptor está listo para usar! 🎉**

Ya no necesitas preocuparte por agregar tokens manualmente a tus peticiones. El sistema se encarga de todo automáticamente.