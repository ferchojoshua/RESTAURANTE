import apiService from '../services/apiService';
import apiClient from '../helpers/ApiClient';

/**
 * Script de prueba para verificar que el interceptor de Axios funciona correctamente
 * Este archivo puede ser importado y ejecutado para probar la funcionalidad
 */

// Función para simular cookies (para testing)
const setCookieForTest = (name, value) => {
  document.cookie = `${name}=${value}; path=/; max-age=3600`;
};

// Función para limpiar cookies de prueba
const clearTestCookies = () => {
  document.cookie = 'accessToken=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT';
};

// Test 1: Verificar que el interceptor agrega el token automáticamente
export const testTokenInterceptor = async () => {
  console.log('🧪 Test 1: Verificando interceptor de token...');
  
  try {
    // Simular un token de prueba
    const testToken = 'test-jwt-token-123';
    setCookieForTest('accessToken', testToken);
    
    // Interceptar la configuración de la request para verificar el header
    let capturedConfig = null;
    
    const originalRequest = apiClient.interceptors.request.handlers[0].fulfilled;
    apiClient.interceptors.request.handlers[0].fulfilled = (config) => {
      capturedConfig = originalRequest(config);
      return capturedConfig;
    };
    
    // Hacer una petición de prueba (que fallará, pero nos permite capturar la config)
    try {
      await apiService.get('/test-endpoint');
    } catch (error) {
      // Esperamos que falle, solo queremos verificar la configuración
    }
    
    // Verificar que el token se agregó correctamente
    if (capturedConfig && capturedConfig.headers.Authorization === `Bearer ${testToken}`) {
      console.log('✅ Test 1 PASÓ: Token agregado correctamente al header Authorization');
      console.log(`   Header: ${capturedConfig.headers.Authorization}`);
      return true;
    } else {
      console.log('❌ Test 1 FALLÓ: Token no se agregó correctamente');
      console.log('   Config capturada:', capturedConfig);
      return false;
    }
  } catch (error) {
    console.log('❌ Test 1 ERROR:', error.message);
    return false;
  } finally {
    clearTestCookies();
  }
};

// Test 2: Verificar que funciona sin token
export const testWithoutToken = async () => {
  console.log('🧪 Test 2: Verificando comportamiento sin token...');
  
  try {
    clearTestCookies();
    
    // Interceptar la configuración de la request
    let capturedConfig = null;
    
    const originalRequest = apiClient.interceptors.request.handlers[0].fulfilled;
    apiClient.interceptors.request.handlers[0].fulfilled = (config) => {
      capturedConfig = originalRequest(config);
      return capturedConfig;
    };
    
    // Hacer una petición de prueba
    try {
      await apiService.get('/test-endpoint');
    } catch (error) {
      // Esperamos que falle, solo queremos verificar la configuración
    }
    
    // Verificar que no se agregó el header Authorization
    if (capturedConfig && !capturedConfig.headers.Authorization) {
      console.log('✅ Test 2 PASÓ: Sin token, no se agrega header Authorization');
      return true;
    } else {
      console.log('❌ Test 2 FALLÓ: Se agregó header Authorization sin token');
      console.log('   Authorization header:', capturedConfig?.headers?.Authorization);
      return false;
    }
  } catch (error) {
    console.log('❌ Test 2 ERROR:', error.message);
    return false;
  }
};

// Test 3: Verificar que el parámetro lang se agrega correctamente
export const testLangParameter = async () => {
  console.log('🧪 Test 3: Verificando parámetro lang...');
  
  try {
    // Simular localStorage con idioma
    localStorage.setItem('lang', 'es');
    
    let capturedConfig = null;
    
    const originalRequest = apiClient.interceptors.request.handlers[0].fulfilled;
    apiClient.interceptors.request.handlers[0].fulfilled = (config) => {
      capturedConfig = originalRequest(config);
      return capturedConfig;
    };
    
    // Hacer una petición de prueba
    try {
      await apiService.get('/test-endpoint');
    } catch (error) {
      // Esperamos que falle, solo queremos verificar la configuración
    }
    
    // Verificar que se agregó el parámetro lang
    if (capturedConfig && capturedConfig.url.includes('lang=es')) {
      console.log('✅ Test 3 PASÓ: Parámetro lang agregado correctamente');
      console.log(`   URL: ${capturedConfig.url}`);
      return true;
    } else {
      console.log('❌ Test 3 FALLÓ: Parámetro lang no se agregó');
      console.log('   URL:', capturedConfig?.url);
      return false;
    }
  } catch (error) {
    console.log('❌ Test 3 ERROR:', error.message);
    return false;
  }
};

// Test 4: Verificar withCredentials
export const testWithCredentials = async () => {
  console.log('🧪 Test 4: Verificando withCredentials...');
  
  try {
    let capturedConfig = null;
    
    const originalRequest = apiClient.interceptors.request.handlers[0].fulfilled;
    apiClient.interceptors.request.handlers[0].fulfilled = (config) => {
      capturedConfig = originalRequest(config);
      return capturedConfig;
    };
    
    // Hacer una petición de prueba
    try {
      await apiService.get('/test-endpoint');
    } catch (error) {
      // Esperamos que falle, solo queremos verificar la configuración
    }
    
    // Verificar que withCredentials está habilitado
    if (capturedConfig && capturedConfig.withCredentials === true) {
      console.log('✅ Test 4 PASÓ: withCredentials habilitado correctamente');
      return true;
    } else {
      console.log('❌ Test 4 FALLÓ: withCredentials no está habilitado');
      console.log('   withCredentials:', capturedConfig?.withCredentials);
      return false;
    }
  } catch (error) {
    console.log('❌ Test 4 ERROR:', error.message);
    return false;
  }
};

// Función para ejecutar todos los tests
export const runAllTests = async () => {
  console.log('🚀 Iniciando tests del interceptor de Axios...');
  console.log('================================================');
  
  const results = [];
  
  results.push(await testTokenInterceptor());
  results.push(await testWithoutToken());
  results.push(await testLangParameter());
  results.push(await testWithCredentials());
  
  console.log('================================================');
  
  const passed = results.filter(r => r).length;
  const total = results.length;
  
  if (passed === total) {
    console.log(`🎉 TODOS LOS TESTS PASARON (${passed}/${total})`);
    console.log('✅ El interceptor de Axios funciona correctamente!');
  } else {
    console.log(`⚠️  ALGUNOS TESTS FALLARON (${passed}/${total})`);
    console.log('❌ Revisar la implementación del interceptor');
  }
  
  return { passed, total, success: passed === total };
};

// Función para testing manual en la consola del navegador
export const manualTest = () => {
  console.log('🔧 Test manual del interceptor:');
  console.log('1. Abre las DevTools del navegador');
  console.log('2. Ve a la pestaña Network');
  console.log('3. Ejecuta: apiService.getSettings()');
  console.log('4. Verifica que la petición incluye:');
  console.log('   - Header Authorization: Bearer [token]');
  console.log('   - Parámetro lang=es');
  console.log('   - withCredentials habilitado');
};

// Exportar para uso en consola
if (typeof window !== 'undefined') {
  window.apiInterceptorTest = {
    runAllTests,
    testTokenInterceptor,
    testWithoutToken,
    testLangParameter,
    testWithCredentials,
    manualTest
  };
}