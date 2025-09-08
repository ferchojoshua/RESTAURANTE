import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Page from "../../components/Page";
import AuthStatusNotification from "../../components/AuthStatusNotification";
import {
  IconDeviceDesktop,
  IconPlus,
  IconPrinter,
  IconTrash,
  IconX,
  IconEdit,
  IconUsb,
  IconNetwork,
  IconRefresh,
  IconPlayerPlay,
  IconPlayerStop,
  IconSettings
} from "@tabler/icons-react";
import { iconStroke } from "../../config/config";
import { toast } from "react-hot-toast";
import {
  getPrinterStations,
  createPrinterStation,
  updatePrinterStation,
  deletePrinterStation,
  getCategoryAssignments,
  setCategoryAssignment,
  removeCategoryAssignment
} from "../../controllers/printer_routing.controller";
import { detectUSBPrinters, listAllPrinters } from "../../controllers/usb_printer.controller";
import { useCategories } from "../../controllers/settings.controller";
import {
  handleSyncWithToast,
  handleAutoSyncToggle,
  getSyncStatus
} from "../../controllers/printer_sync.controller";
import { checkAuthenticationStatus } from "../../helpers/AuthStatus";
import { useNavigate } from "react-router-dom";

export default function PrinterRoutingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: categoriesData, isLoading: categoriesLoading } = useCategories();

  const [state, setState] = useState({
    isLoading: true,
    stations: [],
    assignments: [],
    usbPrinters: [],
    isDetectingUSB: false,
    lastUSBDetection: null,
    showStationModal: false,
    editingStation: null,
    // Estado para sincronización automática
    autoSyncEnabled: false,
    autoSyncInterval: 30,
    isSyncing: false,
    lastSyncTime: null,
    syncStatus: null,
    stationForm: {
      stationName: '',
      stationType: 'kitchen',
      connectionType: 'network',
      printerName: '',
      printerIp: '',
      printerPort: 9100,
      usbPrinterName: '',
      printerType: 'thermal',
      isActive: true,
      isDefault: false,
      printHeader: true,
      printFooter: true,
      headerText: '',
      footerText: '',
      paperWidth: 80,
      fontSize: 'medium'
    }
  });

  // Cargar estaciones y asignaciones
  useEffect(() => {
    loadData();
    loadSyncStatus();
  }, []);

  // Auto-refresh de USB cada 30 segundos (menos agresivo)
  useEffect(() => {
    // Detectar impresoras USB al inicio
    handleDetectUSBPrinters();
    
    // Auto-refresh cada 30 segundos
    const interval = setInterval(() => {
      handleDetectUSBPrinters();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async (retryCount = 0) => {
    try {
      setState(prev => ({ ...prev, isLoading: true }));
      
      // Verificar autenticación antes de cargar datos (solo redirigir si no hay ninguna cookie)
      const authStatus = checkAuthenticationStatus();
      if (!authStatus.isAuthenticated && !authStatus.hasAccessToken && !authStatus.hasRefreshToken) {
        console.warn('⚠️ Usuario no autenticado, redirigiendo al login...');
        toast.error('Por favor, inicia sesión para acceder a esta página.');
        navigate('/login');
        return;
      }
      
      // Si hay cookies pero falta el access token, intentar continuar (puede renovarse automáticamente)
      if (!authStatus.hasAccessToken && authStatus.hasRefreshToken) {
        console.warn('⚠️ Access token faltante, pero refresh token presente. Intentando cargar datos...');
      }
      
      console.log('🔄 Cargando datos de impresoras... (intento:', retryCount + 1, ')');
      
      // Cargar datos con manejo individual de errores
      let stationsData = [];
      let assignmentsData = [];
      let hasErrors = false;
      
      try {
        const stationsRes = await getPrinterStations();
        if (stationsRes?.data?.stations) {
          stationsData = stationsRes.data.stations;
          console.log('✅ Estaciones cargadas:', stationsData.length);
        } else {
          console.warn('⚠️ Respuesta de estaciones sin formato esperado:', stationsRes);
        }
      } catch (stationError) {
        console.error('❌ Error cargando estaciones:', stationError);
        hasErrors = true;
        
        // Verificar si es un error de autenticación del servidor (401)
        if (stationError.response?.status === 401) {
          console.warn('⚠️ Error 401 del servidor, redirigiendo al login...');
          toast.error('Sesión expirada. Por favor, inicia sesión nuevamente.');
          navigate('/login');
          return;
        }
        
        // Mostrar error específico si está disponible
        const errorMsg = stationError.response?.data?.message || stationError.message;
        toast.error(`Error cargando estaciones: ${errorMsg}`);
      }
      
      try {
        const assignmentsRes = await getCategoryAssignments();
        if (assignmentsRes?.data?.assignments) {
          assignmentsData = assignmentsRes.data.assignments;
          console.log('✅ Asignaciones cargadas:', assignmentsData.length);
        } else {
          console.warn('⚠️ Respuesta de asignaciones sin formato esperado:', assignmentsRes);
        }
      } catch (assignmentError) {
        console.error('❌ Error cargando asignaciones:', assignmentError);
        hasErrors = true;
        
        // Verificar si es un error de autenticación del servidor (401)
        if (assignmentError.response?.status === 401) {
          console.warn('⚠️ Error 401 del servidor, redirigiendo al login...');
          toast.error('Sesión expirada. Por favor, inicia sesión nuevamente.');
          navigate('/login');
          return;
        }
        
        // Mostrar error específico si está disponible
        const errorMsg = assignmentError.response?.data?.message || assignmentError.message;
        toast.error(`Error cargando asignaciones: ${errorMsg}`);
      }
      
      setState(prev => ({
        ...prev,
        stations: stationsData,
        assignments: assignmentsData,
        isLoading: false
      }));
      
      // Si hubo errores pero es el primer intento, intentar recargar una vez más
      if (hasErrors && retryCount === 0) {
        console.log('🔄 Reintentando carga de datos en 2 segundos...');
        setTimeout(() => {
          loadData(1);
        }, 2000);
        return;
      }
      
      if (!hasErrors) {
        console.log('✅ Datos cargados exitosamente');
      }
      
    } catch (error) {
      console.error('❌ Error general cargando datos:', error);
      
      // Mostrar error más específico
      let errorMessage = t('printer.error_loading_data');
      if (error.response?.status === 401) {
        errorMessage = 'Error de autenticación. Por favor, inicia sesión nuevamente.';
      } else if (error.response?.status === 403) {
        errorMessage = 'No tienes permisos para acceder a esta funcionalidad.';
      } else if (error.response?.status >= 500) {
        errorMessage = 'Error del servidor. Reintentando en unos segundos...';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      
      toast.error(errorMessage);
      setState(prev => ({ ...prev, isLoading: false }));
      
      // Reintentar automáticamente en caso de error del servidor
      if (error.response?.status >= 500 && retryCount === 0) {
        console.log('🔄 Reintentando por error del servidor en 3 segundos...');
        setTimeout(() => {
          loadData(1);
        }, 3000);
      }
    }
  };

  const handleDetectUSBPrinters = async (showToast = false) => {
    try {
      setState(prev => ({ ...prev, isDetectingUSB: true }));
      
      if (showToast) {
        toast.loading(t('printer.detecting_usb_printers'));
      }
      
      console.log("🔍 Detectando impresoras USB...");
      const response = await detectUSBPrinters();
      console.log("🔍 Respuesta:", response);
      
      setState(prev => ({ 
        ...prev, 
        isDetectingUSB: false,
        lastUSBDetection: new Date().toLocaleTimeString()
      }));
      
      if (showToast) {
        toast.dismiss();
      }
      
      if (response?.success && Array.isArray(response.printers)) {
        console.log("🔍 Impresoras encontradas:", response.printers);
        console.log("🔍 Tipos de impresoras:", response.printers.map(p => ({ name: p.name, type: p.connectionType, isDev: p.isDevelopmentExample })));
        console.log("🔍 Nombres exactos para selección:");
        response.printers.forEach((printer, i) => {
          console.log(`   ${i + 1}. "${printer.name}" (source: ${printer.source})`);
        });
        
        setState(prev => ({ ...prev, usbPrinters: response.printers }));
        
        if (showToast) {
          toast.success(`${response.printers.length} ${t('printer.usb_printers_detected')}`);
        }
      } else {
        console.log("🔍 No se encontraron impresoras o formato incorrecto");
        console.log("🔍 Respuesta completa:", response);
        setState(prev => ({ ...prev, usbPrinters: [] }));
        
        if (showToast) {
          toast.info(t('printer.no_usb_printers_detected'));
        }
      }
    } catch (error) {
      console.error("❌ Error detectando USB:", error);
      setState(prev => ({ 
        ...prev, 
        usbPrinters: [], 
        isDetectingUSB: false,
        lastUSBDetection: new Date().toLocaleTimeString()
      }));
      
      if (showToast) {
        toast.dismiss();
        
        // Verificar si es un error de autenticación del servidor (401)
        if (error.response?.status === 401) {
          console.warn('⚠️ Error 401 del servidor en detección USB, redirigiendo al login...');
          toast.error('Sesión expirada. Por favor, inicia sesión nuevamente.');
          navigate('/login');
          return;
        }
        
        // Verificar si es un error de conexión al backend
        if (error.code === 'ERR_NETWORK' || error.message.includes('ERR_CONNECTION_REFUSED')) {
          toast.error('Error de conexión con el servidor. Verifica que el backend esté funcionando.');
        } else {
          toast.error(t('printer.error_detecting_usb_printers'));
        }
      }
    }
  };

  const getStationTypeColor = (type) => {
    switch (type) {
      case 'kitchen': return 'bg-orange-100 text-orange-800';
      case 'bar': return 'bg-blue-100 text-blue-800';
      case 'receipt': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getAssignedStation = (categoryId) => {
    const assignment = state.assignments.find(a => a.category_id === categoryId);
    return assignment ? state.stations.find(s => s.id === assignment.printer_station_id) : null;
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    
    // Log especial para usbPrinterName
    if (name === 'usbPrinterName') {
      console.log("🖨️ Seleccionando impresora USB:", newValue);
    }
    
    setState(prev => ({
      ...prev,
      stationForm: {
        ...prev.stationForm,
        [name]: newValue
      }
    }));
    
    // Log del estado completo del formulario después del cambio
    setTimeout(() => {
      console.log("📝 Estado actual del formulario:", {
        connectionType: state.stationForm.connectionType,
        usbPrinterName: state.stationForm.usbPrinterName,
        [name]: newValue
      });
    }, 100);
  };

  const resetForm = () => {
    setState(prev => ({
      ...prev,
      editingStation: null,
      showStationModal: false,
      stationForm: {
        stationName: '',
        stationType: 'kitchen',
        connectionType: 'network',
        printerName: '',
        printerIp: '',
        printerPort: 9100,
        usbPrinterName: '',
        printerType: 'thermal',
        isActive: true,
        isDefault: false,
        printHeader: true,
        printFooter: true,
        headerText: '',
        footerText: '',
        paperWidth: 58,
        fontSize: 'medium'
      }
    }));
  };

  const handleAddStation = () => {
    console.log("➕ Abriendo modal para agregar estación");
    setState(prev => ({ ...prev, showStationModal: true, editingStation: null }));
    // Refrescar impresoras USB cuando se abre el modal
    console.log("➕ Refrescando impresoras USB...");
    handleDetectUSBPrinters(false);
  };

  const handleEditStation = async (station) => {
    console.log("🔧 Editando estación:", station);
    
    // FORZAR NUEVA DETECCIÓN DE IMPRESORAS SIEMPRE AL EDITAR
    console.log("🔄 FORZANDO nueva detección de impresoras para editar...");
    toast.loading("Detectando impresoras actualizadas...");
    
    try {
      // Limpiar caché y forzar nueva detección
      const response = await detectUSBPrinters(true); // FORZAR REFRESH
      
      // Actualizar el estado con las nuevas impresoras
      if (response?.success && Array.isArray(response.printers)) {
        setState(prev => ({ ...prev, usbPrinters: response.printers }));
      }
      
      toast.dismiss();
      console.log("✅ Impresoras actualizadas para edición");
    } catch (error) {
      toast.dismiss();
      console.error("❌ Error detectando impresoras:", error);
      toast.error("Error detectando impresoras");
    }
    
    setState(prev => ({
      ...prev,
      editingStation: station,
      showStationModal: true,
      stationForm: {
        stationName: station.station_name,
        stationType: station.station_type,
        connectionType: station.connection_type || 'network',
        printerName: station.printerName || '',
        printerIp: station.printerIp || '',
        printerPort: station.printerPort || 9100,
        usbPrinterName: station.usb_printer_name || '',
        printerType: station.printerType || 'thermal',
        isActive: station.isActive !== false,
        isDefault: station.is_default === true,
        printHeader: station.printHeader !== false,
        printFooter: station.printFooter !== false,
        headerText: station.headerText || '',
        footerText: station.footerText || '',
        paperWidth: station.paperWidth || 58,
        fontSize: station.fontSize || 'medium'
      }
    }));
  };

  const handleDeleteStation = async (stationId) => {
    if (!window.confirm(t('printer.confirm_delete_station'))) {
      return;
    }
    
    try {
      const response = await deletePrinterStation(stationId);
      if (response.data.success) {
        toast.success(t('printer.station_deleted'));
        loadData();
      } else {
        toast.error(response.data.message || t('printer.error_deleting_station'));
      }
    } catch (error) {
      console.error(error);
      toast.error(t('printer.error_deleting_station'));
    }
  };

  const handleCreateStation = async (e) => {
    e.preventDefault();
    const { stationForm, editingStation } = state;
    
    try {
      let response;
      
      if (editingStation) {
        response = await updatePrinterStation(editingStation.id, {
          station_name: stationForm.stationName,
          station_type: stationForm.stationType,
          connection_type: stationForm.connectionType,
          printerName: stationForm.printerName,
          printerIp: stationForm.printerIp,
          printerPort: stationForm.printerPort,
          usb_printer_name: stationForm.usbPrinterName,
          printerType: stationForm.printerType,
          isActive: stationForm.isActive,
          is_default: stationForm.isDefault,
          printHeader: stationForm.printHeader,
          printFooter: stationForm.printFooter,
          headerText: stationForm.headerText,
          footerText: stationForm.footerText,
          paperWidth: stationForm.paperWidth,
          fontSize: stationForm.fontSize
        });
        
        if (response.data.success) {
          toast.success(t('printer.station_updated'));
          resetForm();
          loadData();
        } else {
          toast.error(response.data.message || t('printer.error_updating_station'));
        }
      } else {
        // Mostrar toast de carga
        toast.loading(t('printer.creating_station'));
        
        // Crear objeto con los datos correctos
        const stationData = {
          station_name: stationForm.stationName,
          station_type: stationForm.stationType,
          connection_type: stationForm.connectionType,
          printerName: stationForm.printerName,
          printerIp: stationForm.printerIp,
          printerPort: stationForm.printerPort,
          usb_printer_name: stationForm.usbPrinterName,
          printerType: stationForm.printerType,
          isActive: stationForm.isActive,
          is_default: stationForm.isDefault,
          printHeader: stationForm.printHeader,
          printFooter: stationForm.printFooter,
          headerText: stationForm.headerText,
          footerText: stationForm.footerText,
          paperWidth: stationForm.paperWidth,
          fontSize: stationForm.fontSize
        };
        
        // VALIDACIÓN CRÍTICA: Verificar que tenemos impresora USB cuando es necesario
        if (stationData.connection_type === 'usb' && !stationData.usb_printer_name) {
          console.error("❌ ERROR: Falta usb_printer_name para conexión USB");
          console.error("❌ Form data:", stationForm);
          toast.error("Por favor selecciona una impresora USB");
          return;
        }
        
        console.log("🚀 Datos de la estación a crear:", stationData);
        console.log("🖨️ USB Printer Name específico:", stationData.usb_printer_name);
        console.log("🔧 Connection Type:", stationData.connection_type);
        
        response = await createPrinterStation(stationData);
        
        // Descartar toast de carga
        toast.dismiss();
        
        if (response.data.success) {
          toast.success(t('printer.station_created'));
          resetForm();
          loadData();
        } else {
          toast.error(response.data.message || t('printer.error_creating_station'));
        }
      }
    } catch (error) {
      console.error(error);
      toast.error(t('printer.error_saving_station'));
    }
  };

  const handleAssignCategory = async (categoryId, stationId) => {
    try {
      console.log(`Asignando categoría ${categoryId} a estación ${stationId}`);
      
      // Mostrar toast de carga
      toast.loading(t('printer.assigning_category'));
      
      const response = await setCategoryAssignment(categoryId, stationId);
      
      // Descartar toast de carga
      toast.dismiss();
      
      if (response.data && response.data.success) {
        toast.success(t('printer.category_assigned'));
        // Recargar datos después de un breve retraso
        setTimeout(() => {
          loadData();
        }, 500);
      } else {
        const errorMsg = response.data?.message || t('printer.error_assigning_category');
        console.error('Error en respuesta:', errorMsg);
        toast.error(errorMsg);
      }
    } catch (error) {
      console.error('Error al asignar categoría:', error);
      toast.dismiss();
      
      // Mostrar mensaje de error más detallado si está disponible
      if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error(t('printer.error_assigning_category'));
      }
      
      // Intentar recargar los datos de todas formas
      setTimeout(() => {
        loadData();
      }, 1000);
    }
  };

  const handleRemoveAssignment = async (categoryId) => {
    try {
      console.log(`Eliminando asignación para categoría ${categoryId}`);
      
      // Mostrar toast de carga
      toast.loading(t('printer.removing_assignment'));
      
      const response = await removeCategoryAssignment(categoryId);
      
      // Descartar toast de carga
      toast.dismiss();
      
      if (response.data && response.data.success) {
        toast.success(t('printer.category_unassigned'));
        // Recargar datos después de un breve retraso
        setTimeout(() => {
          loadData();
        }, 500);
      } else {
        const errorMsg = response.data?.message || t('printer.error_unassigning_category');
        console.error('Error en respuesta:', errorMsg);
        toast.error(errorMsg);
      }
    } catch (error) {
      console.error('Error al eliminar asignación:', error);
      toast.dismiss();
      
      // Mostrar mensaje de error más detallado si está disponible
      if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error(t('printer.error_unassigning_category'));
      }
      
      // Intentar recargar los datos de todas formas
      setTimeout(() => {
        loadData();
      }, 1000);
    }
  };

  // Funciones para sincronización automática
  const loadSyncStatus = async () => {
    try {
      const status = await getSyncStatus();
      setState(prev => ({
        ...prev,
        autoSyncEnabled: status.isRunning || false,
        autoSyncInterval: status.intervalMinutes || 30,
        lastSyncTime: status.lastSync || null,
        syncStatus: status
      }));
    } catch (error) {
      console.error('Error cargando estado de sincronización:', error);
    }
  };

  const handleManualSync = async () => {
    setState(prev => ({ ...prev, isSyncing: true }));
    try {
      const result = await handleSyncWithToast();
      setState(prev => ({
        ...prev,
        lastSyncTime: new Date().toLocaleTimeString(),
        isSyncing: false
      }));
      // Recargar estaciones después de la sincronización
      loadData();
    } catch (error) {
      setState(prev => ({ ...prev, isSyncing: false }));
    }
  };

  const handleToggleAutoSync = async () => {
    try {
      const newState = !state.autoSyncEnabled;
      await handleAutoSyncToggle(newState, state.autoSyncInterval);
      setState(prev => ({
        ...prev,
        autoSyncEnabled: newState,
        lastSyncTime: newState ? new Date().toLocaleTimeString() : prev.lastSyncTime
      }));
    } catch (error) {
      console.error('Error toggling auto sync:', error);
    }
  };

  const handleIntervalChange = (newInterval) => {
    setState(prev => ({ ...prev, autoSyncInterval: newInterval }));
  };

  if (state.isLoading || categoriesLoading) {
    return (
      <Page>
        <div className="flex items-center justify-center py-12">
          <div className="loading loading-spinner loading-lg"></div>
        </div>
      </Page>
    );
  }

  return (
    <Page>
      <AuthStatusNotification />
      <div className="flex items-center gap-6 mb-6">
        <h3 className="text-3xl font-light">{t('printer.routing_configuration')}</h3>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ESTACIONES */}
        <div className="bg-white dark:bg-restro-gray rounded-2xl p-6 border border-restro-border-green">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-xl font-semibold flex items-center gap-2">
              <IconPrinter size={24} stroke={iconStroke} />
              {t('printer.stations')}
            </h4>
            <button onClick={handleAddStation} className="btn btn-sm bg-green-600 hover:bg-green-700 text-white border-none">
              <IconPlus size={18} stroke={iconStroke} /> {t('printer.new_station')}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {state.stations.map(station => (
              <div key={station.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                <div>
                  <div className="font-medium">{station.station_name}</div>
                  <div className={`text-sm ${getStationTypeColor(station.station_type)}`}>{station.station_type}</div>
                  <div className="text-xs text-gray-500 flex items-center gap-1">
                    {station.connection_type === 'usb' ? (
                      <>
                        <IconUsb size={14} />
                        <span className="text-green-600">{station.usb_printer_name || t('printer.not_connected')}</span>
                      </>
                    ) : (
                      <>
                        <IconNetwork size={14} />
                        <span>{station.printerName || ''} ({station.printerIp || ''})</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => handleEditStation(station)} className="btn btn-sm btn-warning">
                    <IconEdit size={16} stroke={iconStroke} />
                  </button>
                  <button onClick={() => handleDeleteStation(station.id)} className="btn btn-sm btn-error">
                    <IconTrash size={16} stroke={iconStroke} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CATEGORÍAS */}
        <div className="bg-white dark:bg-restro-gray rounded-2xl p-6 border border-restro-border-green">
          <h4 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <IconDeviceDesktop size={24} stroke={iconStroke} /> {t('printer.category_assignments')}
          </h4>
          
          {/* Explicación */}
          <div className="mb-4 p-3 bg-blue-50 text-blue-800 rounded-lg text-sm">
            <p>{t('printer.category_assignments_help')}</p>
          </div>
          
          {!Array.isArray(categoriesData) || categoriesData.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              {t('printer.no_categories_available')}
            </div>
          ) : (
            <>
              {/* Contador de categorías */}
              <div className="mb-2 text-sm text-gray-500">
                {t('printer.showing_categories', { count: categoriesData.length })}
              </div>
              
              {/* Lista de categorías (limitada a 10) */}
              <div className="grid grid-cols-1 gap-3 max-h-[400px] overflow-y-auto">
                {categoriesData.slice(0, 10).map(category => {
                  const assignedStation = getAssignedStation(category.id);
                  return (
                    <div key={category.id} className="flex items-center justify-between p-2 border rounded-lg hover:bg-gray-50">
                      <span className="font-medium">{category.name}</span>
                      <div className="flex items-center gap-2">
                        {assignedStation ? (
                          <>
                            <span className="text-sm bg-green-100 text-green-800 px-2 py-1 rounded">
                              {assignedStation.station_name}
                            </span>
                            <button 
                              onClick={() => handleRemoveAssignment(category.id)}
                              className="btn btn-xs btn-ghost text-red-500"
                              title={t('printer.remove_assignment')}
                            >
                              <IconX size={14} stroke={iconStroke} />
                            </button>
                          </>
                        ) : (
                          <select 
                            className="select select-sm w-48" 
                            value="" 
                            onChange={(e) => {
                              if (e.target.value) {
                                handleAssignCategory(category.id, e.target.value);
                              }
                            }}
                          >
                            <option value="" disabled>{t('printer.select_station')}</option>
                            {Array.isArray(state.stations) && state.stations.length > 0 ? (
                              state.stations.map(s => (
                                <option key={s.id} value={s.id}>{s.station_name}</option>
                              ))
                            ) : (
                              <option value="" disabled>{t('printer.no_stations_available')}</option>
                            )}
                          </select>
                        )}
                      </div>
                    </div>
                  );
                })}
                
                {/* Mostrar mensaje si hay más categorías */}
                {categoriesData.length > 10 && (
                  <div className="text-center text-sm text-gray-500 p-2">
                    {t('printer.more_categories', { count: categoriesData.length - 10 })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* SECCIÓN DE SINCRONIZACIÓN AUTOMÁTICA */}
      <div className="bg-white dark:bg-restro-gray rounded-2xl p-6 border border-restro-border-green mt-6">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-xl font-semibold flex items-center gap-2">
            <IconSettings size={24} stroke={iconStroke} />
            Sincronización Automática de Impresoras
          </h4>
          <div className="flex items-center gap-2">
            <span className={`text-sm px-2 py-1 rounded-full ${
              state.autoSyncEnabled 
                ? 'bg-green-100 text-green-800' 
                : 'bg-gray-100 text-gray-600'
            }`}>
              {state.autoSyncEnabled ? 'Activa' : 'Inactiva'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Sincronización Manual */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Sincronización Manual</label>
            <button 
              onClick={handleManualSync}
              disabled={state.isSyncing}
              className="btn btn-sm bg-blue-600 hover:bg-blue-700 text-white border-none w-full"
            >
              {state.isSyncing ? (
                <>
                  <div className="loading loading-spinner loading-xs"></div>
                  Sincronizando...
                </>
              ) : (
                <>
                  <IconRefresh size={16} stroke={iconStroke} />
                  Sincronizar Ahora
                </>
              )}
            </button>
            {state.lastSyncTime && (
              <div className="text-xs text-gray-500">
                Última sync: {state.lastSyncTime}
              </div>
            )}
          </div>

          {/* Auto-Sync Toggle */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Sincronización Automática</label>
            <button 
              onClick={handleToggleAutoSync}
              className={`btn btn-sm w-full border-none ${
                state.autoSyncEnabled 
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : 'bg-green-600 hover:bg-green-700 text-white'
              }`}
            >
              {state.autoSyncEnabled ? (
                <>
                  <IconPlayerStop size={16} stroke={iconStroke} />
                  Detener Auto-Sync
                </>
              ) : (
                <>
                  <IconPlayerPlay size={16} stroke={iconStroke} />
                  Iniciar Auto-Sync
                </>
              )}
            </button>
          </div>

          {/* Intervalo */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Intervalo (minutos)</label>
            <select
              value={state.autoSyncInterval}
              onChange={(e) => handleIntervalChange(parseInt(e.target.value))}
              className="select select-bordered select-sm w-full"
              disabled={state.autoSyncEnabled}
            >
              <option value={15}>15 minutos</option>
              <option value={30}>30 minutos</option>
              <option value={60}>1 hora</option>
              <option value={120}>2 horas</option>
              <option value={240}>4 horas</option>
            </select>
            <div className="text-xs text-gray-500">
              {state.autoSyncEnabled ? 'Detén auto-sync para cambiar' : 'Configura antes de iniciar'}
            </div>
          </div>

          {/* Estado */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Estado del Sistema</label>
            <div className="text-sm space-y-1">
              <div className="flex justify-between">
                <span>Estaciones:</span>
                <span className="font-medium">{state.stations.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Asignaciones:</span>
                <span className="font-medium">{state.assignments.length}</span>
              </div>
              <div className="flex justify-between">
                <span>USB detectadas:</span>
                <span className="font-medium">{state.usbPrinters.length}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Información adicional */}
        <div className="mt-4 p-3 bg-blue-50 text-blue-800 rounded-lg text-sm">
          <p className="font-medium mb-1">💡 Información sobre la Sincronización Automática:</p>
          <ul className="text-xs space-y-1 ml-4">
            <li>• Detecta automáticamente nuevas impresoras conectadas al sistema</li>
            <li>• Crea estaciones de impresión para impresoras no registradas</li>
            <li>• Actualiza el estado de impresoras existentes</li>
            <li>• Funciona en segundo plano sin interrumpir las operaciones</li>
          </ul>
        </div>
      </div>

      {/* MODAL PARA AGREGAR/EDITAR ESTACIÓN */}
      {state.showStationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-restro-gray rounded-lg p-4 w-full max-w-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="text-lg font-semibold">
                {state.editingStation ? t('printer.edit_station') : t('printer.add_station')}
              </h3>
              <button onClick={resetForm} className="btn btn-sm btn-ghost">
                <IconX size={16} stroke={iconStroke} />
              </button>
            </div>

            <form onSubmit={handleCreateStation} className="space-y-3">
              {/* Nombre de la estación */}
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text">{t('printer.station_name')}</span>
                </label>
                <input
                  type="text"
                  name="stationName"
                  value={state.stationForm.stationName}
                  onChange={handleInputChange}
                  className="input input-bordered input-sm"
                  required
                />
              </div>

              {/* Tipo de estación */}
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text">{t('printer.station_type')}</span>
                </label>
                <select
                  name="stationType"
                  value={state.stationForm.stationType}
                  onChange={handleInputChange}
                  className="select select-bordered select-sm"
                  required
                >
                  <option value="kitchen">{t('printer.kitchen')}</option>
                  <option value="bar">{t('printer.bar')}</option>
                  <option value="receipt">{t('printer.receipt')}</option>
                  <option value="general">{t('printer.general')}</option>
                </select>
              </div>

              {/* Tipo de conexión */}
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text">{t('printer.connection_type')}</span>
                </label>
                <select
                  name="connectionType"
                  value={state.stationForm.connectionType}
                  onChange={handleInputChange}
                  className="select select-bordered select-sm"
                  required
                >
                  <option value="network">{t('printer.network')}</option>
                  <option value="usb">{t('printer.usb')}</option>
                </select>
              </div>

              {/* Campos según tipo de conexión */}
              {state.stationForm.connectionType === 'network' ? (
                <div className="space-y-3">
                  {/* IP de la impresora */}
                  <div className="form-control">
                    <label className="label py-1">
                      <span className="label-text">{t('printer.printer_ip')}</span>
                    </label>
                    <input
                      type="text"
                      name="printerIp"
                      value={state.stationForm.printerIp}
                      onChange={handleInputChange}
                      className="input input-bordered input-sm"
                      required
                    />
                  </div>

                  {/* Puerto */}
                  <div className="form-control">
                    <label className="label py-1">
                      <span className="label-text">{t('printer.printer_port')}</span>
                    </label>
                    <input
                      type="number"
                      name="printerPort"
                      value={state.stationForm.printerPort}
                      onChange={handleInputChange}
                      className="input input-bordered input-sm"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="form-control">
                  <label className="label py-1">
                    <span className="label-text">{t('printer.select_usb_printer')}</span>
                  </label>
                  
                  <div className="flex gap-2 mb-2 items-center">
                    <button 
                      type="button" 
                      onClick={() => handleDetectUSBPrinters(true)}
                      disabled={state.isDetectingUSB}
                      className="btn btn-sm btn-outline"
                    >
                      {state.isDetectingUSB ? (
                        <>
                          <span className="loading loading-spinner loading-xs"></span>
                          Detectando...
                        </>
                      ) : (
                        <>
                          <IconUsb size={16} stroke={iconStroke} /> 
                          Refrescar
                        </>
                      )}
                    </button>
                    {state.lastUSBDetection && (
                      <div className="text-xs text-gray-400">
                        Última: {state.lastUSBDetection}
                      </div>
                    )}
                    <div className="text-xs text-blue-600">
                      {Array.isArray(state.usbPrinters) ? state.usbPrinters.length : 0} detectadas
                    </div>
                  </div>
                  
                  {Array.isArray(state.usbPrinters) && state.usbPrinters.length > 0 ? (
                    <>
                    <select
                      name="usbPrinterName"
                      value={state.stationForm.usbPrinterName}
                      onChange={handleInputChange}
                      className="select select-bordered select-sm"
                      required
                    >
                      <option value="" disabled>{t('printer.select_printer')}</option>
                      {state.usbPrinters.map((printer, index) => (
                        <option key={`printer-${index}-${printer.name || 'unknown'}`} value={printer.name}>
                            {printer.infoText || `${printer.name} (${printer.connectionType || printer.port})`}
                        </option>
                      ))}
                    </select>
                      <div className="text-xs text-green-600 mt-1">
                        ✅ {state.usbPrinters.length} impresora(s) detectada(s)
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col gap-2">
                      <div className="text-sm text-gray-500">
                        {t('printer.no_usb_printers_detected')}
                        {state.lastUSBDetection && (
                          <div className="text-xs text-gray-400 mt-1">
                            Última detección: {state.lastUSBDetection}
                          </div>
                        )}
                      </div>
                      <button 
                        type="button" 
                        onClick={() => handleDetectUSBPrinters(true)}
                        disabled={state.isDetectingUSB}
                        className="btn btn-sm btn-primary"
                      >
                        {state.isDetectingUSB ? (
                          <>
                            <span className="loading loading-spinner loading-xs"></span>
                            Detectando...
                          </>
                        ) : (
                          <>
                            <IconUsb size={16} stroke={iconStroke} /> 
                            {t('printer.detect_usb')}
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Ancho del papel */}
              <div className="form-control">
                <label className="label py-1">
                  <span className="label-text">{t('printer.paper_width')}</span>
                </label>
                <select
                  name="paperWidth"
                  value={state.stationForm.paperWidth}
                  onChange={handleInputChange}
                  className="select select-bordered select-sm"
                  required
                >
                  <option value="58">58mm</option>
                  <option value="80">80mm</option>
                </select>
              </div>

              {/* Opciones adicionales */}
              <div className="flex flex-wrap gap-4 mt-2">
                <label className="label cursor-pointer inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="isDefault"
                    checked={state.stationForm.isDefault}
                    onChange={handleInputChange}
                    className="checkbox checkbox-sm"
                  />
                  <span className="label-text">{t('printer.is_default')}</span>
                </label>

                <label className="label cursor-pointer inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="isActive"
                    checked={state.stationForm.isActive}
                    onChange={handleInputChange}
                    className="checkbox checkbox-sm"
                  />
                  <span className="label-text">{t('printer.is_active')}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 mt-4">
                <button type="button" onClick={resetForm} className="btn btn-sm btn-ghost">
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-sm btn-primary">
                  {state.editingStation ? t('common.update') : t('common.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Page>
  );
}