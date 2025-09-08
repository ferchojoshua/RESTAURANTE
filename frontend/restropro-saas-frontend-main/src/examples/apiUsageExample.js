import apiService from '../services/apiService';

/**
 * Ejemplos de uso del nuevo servicio API con interceptor automático de tokens
 * 
 * El token se extrae automáticamente de las cookies y se agrega como Bearer token
 * a todas las peticiones. No necesitas manejar la autenticación manualmente.
 */

// Ejemplo 1: Obtener configuraciones de la tienda
export const getStoreSettings = async () => {
  try {
    const settings = await apiService.getSettings('es');
    console.log('Configuraciones obtenidas:', settings);
    return settings;
  } catch (error) {
    console.error('Error al obtener configuraciones:', error);
    throw error;
  }
};

// Ejemplo 2: Obtener órdenes
export const fetchOrders = async () => {
  try {
    const orders = await apiService.getOrders();
    console.log('Órdenes obtenidas:', orders);
    return orders;
  } catch (error) {
    console.error('Error al obtener órdenes:', error);
    throw error;
  }
};

// Ejemplo 3: Inicializar una nueva orden
export const createNewOrder = async () => {
  try {
    const newOrder = await apiService.initOrder();
    console.log('Nueva orden creada:', newOrder);
    return newOrder;
  } catch (error) {
    console.error('Error al crear orden:', error);
    throw error;
  }
};

// Ejemplo 4: Obtener estaciones de impresora
export const getPrinterStations = async () => {
  try {
    const stations = await apiService.getPrinterStations();
    console.log('Estaciones de impresora:', stations);
    return stations;
  } catch (error) {
    console.error('Error al obtener estaciones:', error);
    throw error;
  }
};

// Ejemplo 5: Obtener datos del dashboard
export const getDashboardData = async () => {
  try {
    const dashboard = await apiService.getDashboard();
    console.log('Datos del dashboard:', dashboard);
    return dashboard;
  } catch (error) {
    console.error('Error al obtener dashboard:', error);
    throw error;
  }
};

// Ejemplo 6: Verificar estado de autenticación
export const checkAuthentication = async () => {
  try {
    const authStatus = await apiService.checkAuthStatus();
    if (authStatus.authenticated) {
      console.log('Usuario autenticado:', authStatus.user);
    } else {
      console.log('Usuario no autenticado:', authStatus.error);
    }
    return authStatus;
  } catch (error) {
    console.error('Error al verificar autenticación:', error);
    throw error;
  }
};

// Ejemplo 7: Uso directo con métodos HTTP básicos
export const customApiCall = async () => {
  try {
    // GET request personalizado
    const customData = await apiService.get('/api/v1/custom-endpoint');
    
    // POST request personalizado
    const postResult = await apiService.post('/api/v1/custom-endpoint', {
      data: 'ejemplo'
    });
    
    // PUT request personalizado
    const putResult = await apiService.put('/api/v1/custom-endpoint/1', {
      updatedData: 'nuevo valor'
    });
    
    // DELETE request personalizado
    const deleteResult = await apiService.delete('/api/v1/custom-endpoint/1');
    
    return { customData, postResult, putResult, deleteResult };
  } catch (error) {
    console.error('Error en llamada personalizada:', error);
    throw error;
  }
};

// Ejemplo 8: Manejo de errores específicos
export const handleSpecificErrors = async () => {
  try {
    const data = await apiService.get('/api/v1/protected-endpoint');
    return data;
  } catch (error) {
    // El servicio ya maneja los errores automáticamente
    // pero puedes agregar lógica específica aquí
    if (error.response?.status === 401) {
      // Token expirado o inválido
      console.log('Redirigiendo al login...');
      // window.location.href = '/login';
    } else if (error.response?.status === 403) {
      // Sin permisos
      console.log('Acceso denegado');
    }
    throw error;
  }
};

// Ejemplo de uso en un componente React
export const ExampleComponent = () => {
  const [settings, setSettings] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const data = await getStoreSettings();
      setSettings(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    loadSettings();
  }, []);

  if (loading) return <div>Cargando...</div>;
  if (error) return <div>Error: {error}</div>;
  if (!settings) return <div>No hay datos</div>;

  return (
    <div>
      <h2>Configuraciones de la Tienda</h2>
      <pre>{JSON.stringify(settings, null, 2)}</pre>
    </div>
  );
};

/**
 * VENTAJAS DEL NUEVO SISTEMA:
 * 
 * 1. ✅ Token automático: Se extrae de las cookies y se agrega automáticamente
 * 2. ✅ Manejo de errores: Errores centralizados con mensajes descriptivos
 * 3. ✅ Métodos simplificados: get(), post(), put(), delete(), patch()
 * 4. ✅ Endpoints predefinidos: Métodos específicos para endpoints comunes
 * 5. ✅ Configuración consistente: withCredentials y lang automáticos
 * 6. ✅ Fácil de usar: Sintaxis simple y clara
 * 7. ✅ Mantenible: Código centralizado y reutilizable
 */