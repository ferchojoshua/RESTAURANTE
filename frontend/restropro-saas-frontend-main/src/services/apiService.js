import apiClient from '../helpers/ApiClient';

/**
 * Servicio API centralizado con interceptor automático de tokens
 * Utiliza cookies para autenticación automática
 */
class ApiService {
  constructor() {
    this.client = apiClient;
  }

  // Métodos HTTP básicos
  async get(url, config = {}) {
    try {
      const response = await this.client.get(url, config);
      return response.data;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async post(url, data = {}, config = {}) {
    try {
      const response = await this.client.post(url, data, config);
      return response.data;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async put(url, data = {}, config = {}) {
    try {
      const response = await this.client.put(url, data, config);
      return response.data;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async delete(url, config = {}) {
    try {
      const response = await this.client.delete(url, config);
      return response.data;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async patch(url, data = {}, config = {}) {
    try {
      const response = await this.client.patch(url, data, config);
      return response.data;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  // Manejo centralizado de errores
  handleError(error) {
    if (error.response) {
      // Error del servidor
      const { status, data } = error.response;
      
      switch (status) {
        case 401:
          console.error('Error de autenticación: Token inválido o expirado');
          break;
        case 403:
          console.error('Error de autorización: Sin permisos suficientes');
          break;
        case 404:
          console.error('Recurso no encontrado');
          break;
        case 422:
          console.error('Error de validación:', data.message || data.errors);
          break;
        case 500:
          console.error('Error interno del servidor');
          break;
        default:
          console.error(`Error ${status}:`, data.message || 'Error desconocido');
      }
    } else if (error.request) {
      // Error de red
      console.error('Error de conexión: No se pudo conectar con el servidor');
    } else {
      // Error de configuración
      console.error('Error de configuración:', error.message);
    }
  }

  // Métodos específicos para endpoints comunes
  async getSettings(lang = 'es') {
    return this.get(`/settings/store-setting?lang=${lang}`);
  }

  async getOrders() {
    return this.get('/orders');
  }

  async initOrder() {
    return this.post('/orders/init');
  }

  async getPrinterStations() {
    return this.get('/printer-routing/stations');
  }

  async getDashboard() {
    return this.get('/dashboard');
  }

  async refreshToken() {
    return this.post('/auth/refresh-token');
  }

  // Método para verificar el estado de autenticación
  async checkAuthStatus() {
    try {
      const response = await this.get('/auth/me');
      return { authenticated: true, user: response };
    } catch (error) {
      return { authenticated: false, error: error.message };
    }
  }
}

// Exportar una instancia singleton
const apiService = new ApiService();
export default apiService;

// También exportar la clase para casos específicos
export { ApiService };