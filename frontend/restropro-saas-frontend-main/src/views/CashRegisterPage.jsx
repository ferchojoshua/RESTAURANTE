import React, { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SocketContext } from "../contexts/SocketContext";
import Page from "../components/Page";
import { 
  IconCash, 
  IconCalendarEvent, 
  IconUser, 
  IconReportMoney, 
  IconX,
  IconRefresh,
  IconPrinter,
  IconEye
} from "@tabler/icons-react";
import { iconStroke } from "../config/config";
import { toast } from "react-hot-toast";
import { 
  openCashRegister, 
  closeCashRegister, 
  getCurrentSession, 
  getSessionsHistory,
  calculateExpectedBalance,
  getSessionReport,
  closeDayAll
} from "../controllers/cash_register.controller";
import { useTheme } from "../contexts/ThemeContext";
import { CURRENCIES } from "../config/currencies.config";
import { useStoreSettings } from "../controllers/settings.controller";
import APIStatus from "../components/APIStatus";
import ApiClient from "../helpers/ApiClient";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";

export default function CashRegisterPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const { data: storeSettings } = useStoreSettings();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);
  
  // Refs
  const openingBalanceRef = useRef();
  const openingNotesRef = useRef();
  const closingBalanceRef = useRef();
  const closingNotesRef = useRef();
  
  const [state, setState] = useState({
    currentSession: null,
    sessions: [],
    isLoading: true,
    apiConnected: null,
    
    // Denominaciones para el cierre
    denominations: [
      { value: 200, quantity: 0, total: 0 },
      { value: 100, quantity: 0, total: 0 },
      { value: 50, quantity: 0, total: 0 },
      { value: 20, quantity: 0, total: 0 },
      { value: 10, quantity: 0, total: 0 },
      { value: 5, quantity: 0, total: 0 },
      { value: 1, quantity: 0, total: 0 },
      { value: 0.5, quantity: 0, total: 0 },
      { value: 0.25, quantity: 0, total: 0 },
      { value: 0.1, quantity: 0, total: 0 },
      { value: 0.05, quantity: 0, total: 0 }
    ],
    
    expectedBalance: 0,
    closingBalance: 0,
    difference: 0,
    salesTotal: 0,
    cashPayments: 0,
    cardPayments: 0
  });

  const currency = CURRENCIES.find(c => c.cc === storeSettings?.currency)?.symbol || "";

  useEffect(() => {
    loadData();
    
    // 🔄 LISTENER PARA AUTO-ACTUALIZAR CUANDO HAY PAGOS
    if (socket && isSocketConnected) {
      const handleCashRegisterUpdate = (data) => {
        console.log('💰 Caja actualizada automáticamente:', data);
        toast.success(`💰 Nueva venta registrada: ${currency}${data.total}`);
        // Recargar datos de la caja
        loadData();
      };

      socket.on('cash_register_updated', handleCashRegisterUpdate);
      
      // Cleanup
      return () => {
        socket.off('cash_register_updated', handleCashRegisterUpdate);
      };
    }
  }, [socket, isSocketConnected]);

  const loadData = async () => {
    try {
      setState(prev => ({ ...prev, isLoading: true }));
      
      // Intentar cargar datos, pero manejar errores 404 gracefully
      let currentSession = null;
      let sessions = [];
      
      try {
        const sessionResponse = await getCurrentSession();
        console.log('🔍 RESPUESTA getCurrentSession:', sessionResponse);
        if (sessionResponse.status === 200) {
          console.log('📦 sessionResponse.data:', sessionResponse.data);
          currentSession = sessionResponse.data.session || sessionResponse.data;
          console.log('✅ currentSession asignado:', currentSession);
        }
      } catch (error) {
        console.warn('Current session not available:', error);
        console.log('❌ Error details:', error.response?.status, error.response?.data);
        // No mostrar error si es 404, simplemente no hay sesión
        if (error.response?.status !== 404) {
          console.error('Error loading current session:', error);
        }
      }
      
      try {
        const historyResponse = await getSessionsHistory(20, 0);
        if (historyResponse.status === 200) {
          sessions = historyResponse.data.data || historyResponse.data || [];
        }
      } catch (error) {
        console.warn('History not available:', error);
        // No mostrar error si es 404, simplemente no hay historial
        if (error.response?.status !== 404) {
          console.error('Error loading history:', error);
        }
      }

      console.log('🏦 CAJA - Current Session:', currentSession);
      console.log('📋 CAJA - Sessions History:', sessions);
      console.log('🔍 CAJA - Tipo de currentSession:', typeof currentSession, currentSession);

      setState(prev => ({
        ...prev,
        currentSession,
        sessions: sessions || [],
        isLoading: false,
        apiConnected: true
      }));
    } catch (error) {
      console.error(error);
      toast.error(t('cash_register.error_loading_data'));
      setState(prev => ({ 
        ...prev, 
        isLoading: false, 
        apiConnected: false,
        sessions: prev.sessions || []
      }));
    }
  };

  const handleOpenCashRegister = async () => {
    const openingBalance = parseFloat(openingBalanceRef.current.value || 0);
    const openingNotes = openingNotesRef.current.value;

    if (openingBalance < 0) {
      toast.error(t('cash_register.invalid_opening_balance'));
      return;
    }

    try {
      toast.loading(t('cash_register.opening_cash_register'));
      const response = await openCashRegister(openingBalance, openingNotes);
      
      if (response.status === 201) {
        toast.dismiss();
        toast.success(response.data.message);
        document.getElementById('modal-open-cash').close();
        
        // Recargar datos con un pequeño delay
        setTimeout(() => {
        loadData();
        }, 1000);
        
        // Limpiar campos
        openingBalanceRef.current.value = '';
        openingNotesRef.current.value = '';
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('cash_register.error_opening');
      toast.error(message);
    }
  };

  const handleCloseCashRegister = async () => {
    const closingBalance = parseFloat(closingBalanceRef.current.value || 0);
    const closingNotes = closingNotesRef.current.value;

    if (!state.currentSession || !state.currentSession.id) {
      toast.error('No hay una sesión activa para cerrar');
      return;
    }

    if (closingBalance < 0) {
      toast.error(t('cash_register.invalid_closing_data'));
      return;
    }

    try {
      console.log('🔒 Cerrando sesión ID:', state.currentSession.id);
      console.log('💰 Balance de cierre:', closingBalance);
      console.log('📝 Notas:', closingNotes);
      
      toast.loading(t('cash_register.closing_cash_register'));
      const response = await closeCashRegister(
        state.currentSession.id,
        closingBalance,
        state.denominations.filter(d => d.quantity > 0),
        closingNotes,
        state.expectedBalance || 0
      );
      
      if (response.status === 200) {
        toast.dismiss();
        toast.success(response.data.message);
        document.getElementById('modal-close-cash').close();
        loadData();
        
        // Reset denominaciones
        setState(prev => ({
          ...prev,
          denominations: prev.denominations.map(d => ({ ...d, quantity: 0, total: 0 })),
          expectedBalance: 0,
          closingBalance: 0,
          difference: 0
        }));
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('cash_register.error_closing');
      toast.error(message);
    }
  };

  const updateDenomination = (index, quantity) => {
    const newDenominations = [...state.denominations];
    const qty = parseInt(quantity) || 0;
    newDenominations[index].quantity = qty;
    newDenominations[index].total = qty * newDenominations[index].value;
    
    const totalCounted = newDenominations.reduce((sum, d) => sum + d.total, 0);
    
    setState(prev => ({
      ...prev,
      denominations: newDenominations,
      closingBalance: totalCounted
    }));
    
    if (closingBalanceRef.current) {
      closingBalanceRef.current.value = totalCounted.toFixed(2);
    }
  };

  const loadExpectedBalance = async () => {
    if (!state.currentSession || !state.currentSession.id) {
      console.log('ℹ️ No hay sesión activa para calcular balance');
      // Solo mostrar error si no es administrador
      if (user?.role !== 'admin') {
        toast.error('No hay una sesión activa para calcular el balance');
      }
      return;
    }
    
    try {
      console.log('🔍 Calculando balance para sesión ID:', state.currentSession.id);
      const response = await calculateExpectedBalance(state.currentSession.id);
      if (response.status === 200) {
        const calculation = response.data.calculation || response.data;
        console.log('💰 BALANCE ESPERADO:', calculation);
        
        setState(prev => ({
          ...prev,
          expectedBalance: calculation.expectedBalance || 0,
          salesTotal: calculation.totalSales || 0,
          cashPayments: calculation.cashPayments || 0,
          cardPayments: calculation.cardPayments || 0
        }));
      }
    } catch (error) {
      console.error('Error calculando balance esperado:', error);
    }
  };

  const forceCloseOrphanSessions = async () => {
    try {
      const response = await ApiClient.post('/api/v1/cash-register/force-close-orphans');
      if (response.status === 200) {
        toast.success(response.data.message);
        loadData(); // Recargar datos después de limpiar
      }
    } catch (error) {
      console.error('Error closing orphan sessions:', error);
      toast.error('Error al cerrar sesiones huérfanas');
    }
  };

  const viewSessionReport = async (sessionId) => {
    try {
      toast.loading(t('cash_register.loading_report'));
      const response = await getSessionReport(sessionId);
      
      if (response.status === 200) {
        toast.dismiss();
        // Aquí podrías abrir un modal con el reporte o navegar a otra página
        console.log('Session Report:', response.data);
        // Para este ejemplo, mostraremos un alert con la información básica
        const { session, transactions } = response.data;
        if (session) {
          const info = `
📊 REPORTE DE SESIÓN

💰 Balance Inicial: ${currency}${parseFloat(session.opening_balance || 0).toFixed(2)}
💵 Balance Final: ${currency}${parseFloat(session.closing_balance || 0).toFixed(2)}
📈 Diferencia: ${currency}${parseFloat(session.difference || 0).toFixed(2)}
🧾 Transacciones: ${transactions ? transactions.length : 0}

📅 Abierto: ${new Date(session.opened_at).toLocaleString()}
${session.closed_at ? `🔒 Cerrado: ${new Date(session.closed_at).toLocaleString()}` : '🟢 Sesión Abierta'}

👤 Cajero: ${session.created_by || 'N/A'}
📝 Notas: ${session.opening_notes || 'Sin notas'}
          `;
          alert(info);
        } else {
          toast.error('No se encontraron datos de la sesión');
        }
      }
    } catch (error) {
      toast.dismiss();
      toast.error(t('cash_register.error_loading_report'));
    }
  };

  const handleCloseDayAll = async () => {
    const closingNotes = document.getElementById('day-closing-notes')?.value || '';
    
    try {
      toast.loading('🌅 Cerrando día y todas las sesiones...');
      const response = await closeDayAll(closingNotes);
      
      console.log('🔍 Response from closeDayAll:', response);
      
      if (response.status === 200) {
        toast.dismiss();
        const data = response.data.data; // Acceso correcto a los datos
        
        const summary = `
🌅 CIERRE DE DÍA COMPLETADO

✅ ${data.closedSessions} sesiones cerradas
💰 Ventas totales: ${currency}${(data.totalSales || 0).toFixed(2)}
💵 Efectivo: ${currency}${(data.totalCash || 0).toFixed(2)}
💳 Tarjetas: ${currency}${(data.totalCard || 0).toFixed(2)}

📋 Sesiones cerradas:
${data.sessions ? data.sessions.map(s => `• ${s.cajero} (ID: ${s.id})`).join('\n') : 'Ninguna'}
        `;
        
        alert(summary);
        document.getElementById('modal-day-closure').close();
        
        // Recargar datos para reflejar cambios
        loadData();
      } else {
        toast.dismiss();
        toast.error('Error al cerrar el día');
      }
    } catch (error) {
      toast.dismiss();
      console.error('Error cerrando día:', error);
      const message = error?.response?.data?.message || 'Error al cerrar el día';
      toast.error(message);
    }
  };

  if (state.isLoading) {
    return <Page className="px-8 py-6">{t('cash_register.loading')}</Page>;
  }

  return (
    <Page className="px-8 py-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-3xl font-light">{t('cash_register.title')}</h3>
        <div className="flex gap-2">
          <button
            onClick={loadData}
            className="flex items-center gap-1 rounded-xl text-restro-text shadow-none transition active:scale-95 px-2 py-1 bg-restro-gray hover:bg-restro-button-hover border border-restro-border-green"
          >
            <IconRefresh size={18} stroke={iconStroke} /> {t('cash_register.refresh')}
          </button>



          {/* 🚨 BOTÓN DE EMERGENCIA */}
          {!state.currentSession && (
            <button
              onClick={forceCloseOrphanSessions}
              className="flex items-center gap-1 rounded-xl text-white shadow-none transition active:scale-95 px-2 py-1 bg-red-600 hover:bg-red-700 text-xs"
              title="Cerrar sesiones huérfanas si hay conflictos"
            >
              🧹 Limpiar
            </button>
          )}
          
          {!state.currentSession ? (
            <button
              onClick={() => document.getElementById('modal-open-cash').showModal()}
              className="flex items-center gap-1 rounded-xl text-white shadow-none transition active:scale-95 px-3 py-2 bg-restro-green hover:bg-restro-green-button-hover"
            >
              <IconCash size={18} stroke={iconStroke} /> {t('cash_register.open_cash_register')}
            </button>
          ) : (
            <div className="flex gap-2">
            <button
              onClick={() => {
                loadExpectedBalance();
                document.getElementById('modal-close-cash').showModal();
              }}
              className="flex items-center gap-1 rounded-xl text-white shadow-none transition active:scale-95 px-3 py-2 bg-restro-red hover:bg-red-500"
              title="Cerrar la sesión actual de caja y contar el efectivo"
            >
              <IconReportMoney size={18} stroke={iconStroke} /> 💰 Cerrar Sesión
            </button>
              
              <button
                onClick={() => document.getElementById('modal-day-closure').showModal()}
                className="flex items-center gap-1 rounded-xl text-white shadow-none transition active:scale-95 px-3 py-2 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800"
                title="Cerrar todas las sesiones del día y generar reporte final"
              >
                <IconCalendarEvent size={18} stroke={iconStroke} /> 🌅 Cierre de Día
            </button>
            </div>
          )}
        </div>
      </div>

      {/* 💰 ESTADO ACTUAL DE LA CAJA */}
      {state.currentSession && (
        <div className="mb-6 p-6 rounded-2xl border-2 border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-700 flex items-center justify-center shadow-lg">
                <IconCash size={20} stroke={iconStroke} className="text-white" />
              </div>
              <div>
                <h4 className="font-bold text-lg text-emerald-800 dark:text-emerald-200">💰 Caja Activa</h4>
                <p className="text-sm text-emerald-600 dark:text-emerald-300">Sesión en curso</p>
              </div>
            </div>
            <div className="bg-emerald-600 text-white px-3 py-1 rounded-full text-sm font-bold">
              🟢 ABIERTA
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm">
              <p className="text-gray-500 mb-1 font-semibold">👤 Cajero</p>
              <p className="font-bold text-emerald-800 dark:text-emerald-200">
                {state.currentSession?.created_by || 'N/A'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm">
              <p className="text-gray-500 mb-1 font-semibold">🕐 Apertura</p>
              <p className="font-bold text-emerald-800 dark:text-emerald-200">
                {state.currentSession?.opened_at ? (() => {
                  try {
                    const date = new Date(state.currentSession.opened_at);
                    return date.toLocaleString('es-ES', {
                      day: '2-digit',
                      month: '2-digit', 
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    });
                  } catch (e) {
                    return 'Fecha no disponible';
                  }
                })() : 'Fecha no disponible'}
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm">
              <p className="text-gray-500 mb-1 font-semibold">💵 Balance Inicial</p>
              <p className="text-xs text-gray-400 mb-1">Dinero con que se abrió la caja</p>
              <p className="font-bold text-emerald-800 dark:text-emerald-200 text-lg">
                {currency}{state.currentSession?.opening_balance ? 
                  parseFloat(state.currentSession.opening_balance).toFixed(2) : 
                  '0.00'
                }
              </p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm">
              <p className="text-gray-500 mb-1 font-semibold">⏱️ Tiempo Activo</p>
              <p className="font-bold text-emerald-800 dark:text-emerald-200">
                {state.currentSession?.opened_at ? (() => {
                  try {
                    const now = new Date();
                    const opened = new Date(state.currentSession.opened_at);
                    if (isNaN(opened.getTime())) {
                      return '0h 0m';
                    }
                    const diffMs = now - opened;
                    const hours = Math.floor(diffMs / (1000 * 60 * 60));
                    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
                    return `${hours}h ${minutes}m`;
                  } catch (e) {
                    return '0h 0m';
                  }
                })() : '0h 0m'}
              </p>
            </div>
          </div>
          
          {/* 📊 RESUMEN DE VENTAS DEL DÍA */}
          <div className="mt-6 p-4 bg-white dark:bg-slate-800 rounded-xl shadow-sm">
            <h5 className="font-bold text-lg mb-4 text-slate-700 dark:text-slate-200 flex items-center gap-2">
              📊 Resumen de Ventas del Día
            </h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="text-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <p className="text-blue-600 dark:text-blue-300 font-semibold">💳 Tarjetas</p>
                <p className="text-xs text-blue-500 mb-1">Pagos con tarjeta</p>
                <p className="text-xl font-bold text-blue-800 dark:text-blue-200">
                  {currency}{state.currentSession?.cardPayments ? 
                    parseFloat(state.currentSession.cardPayments).toFixed(2) : '0.00'}
                </p>
              </div>
              <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="text-green-600 dark:text-green-300 font-semibold">💵 Efectivo</p>
                <p className="text-xs text-green-500 mb-1">Pagos en efectivo</p>
                <p className="text-xl font-bold text-green-800 dark:text-green-200">
                  {currency}{state.currentSession?.cashPayments ? 
                    parseFloat(state.currentSession.cashPayments).toFixed(2) : '0.00'}
                </p>
              </div>
              <div className="text-center p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                <p className="text-orange-600 dark:text-orange-300 font-semibold">🧾 Órdenes</p>
                <p className="text-xs text-orange-500 mb-1">Órdenes procesadas</p>
                <p className="text-xl font-bold text-orange-800 dark:text-orange-200">
                  {state.currentSession?.totalOrders || 0}
                </p>
            </div>
              <div className="text-center p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <p className="text-purple-600 dark:text-purple-300 font-semibold">💰 Total</p>
                <p className="text-xs text-purple-500 mb-1">Ventas totales</p>
                <p className="text-xl font-bold text-purple-800 dark:text-purple-200">
                  {currency}{state.currentSession?.totalSales ? 
                    parseFloat(state.currentSession.totalSales).toFixed(2) : '0.00'}
              </p>
            </div>
            </div>
          </div>
        </div>
      )}

      {/* Historial de sesiones */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-restro-border-green">
        <div className="p-4 border-b border-restro-border-green">
          <h4 className="font-semibold">{t('cash_register.sessions_history')}</h4>
        </div>
        
        <div className="p-4">
          {(!state.sessions || state.sessions.length === 0) ? (
            <p className="text-center text-gray-500 py-8">{t('cash_register.no_sessions')}</p>
          ) : (
            <div className="space-y-3">
              {state.sessions.map((session, index) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-3 rounded-lg border border-restro-border-green hover:bg-restro-gray transition"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      session.status === 'open' ? 'bg-restro-green' : 'bg-gray-500'
                    }`}>
                      <IconCash size={16} stroke={iconStroke} className="text-white" />
                    </div>
                    
                    <div>
                      <p className="font-medium">
                        {new Date(session.opened_at).toLocaleDateString()} - {session.created_by}
                      </p>
                      <p className="text-sm text-gray-500">
                        {t('cash_register.opening_balance')}: {currency}{parseFloat(session.opening_balance).toFixed(2)}
                        {session.status === 'closed' && (
                          <span className="ml-2">
                            | {t('cash_register.closing_balance')}: {currency}{parseFloat(session.closing_balance || 0).toFixed(2)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 rounded text-xs ${
                      session.status === 'open' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {session.status === 'open' ? t('cash_register.open') : t('cash_register.closed')}
                    </span>
                    
                    {session.status === 'closed' && (
                      <button
                        onClick={() => viewSessionReport(session.id)}
                        className="p-1 rounded hover:bg-restro-button-hover transition"
                        title={t('cash_register.view_report')}
                      >
                        <IconEye size={16} stroke={iconStroke} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal: Apertura de caja */}
      <dialog id="modal-open-cash" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box border border-restro-border-green dark:rounded-2xl">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">{t('cash_register.open_cash_register')}</h3>
            <button 
              className="text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" 
              onClick={() => document.getElementById('modal-open-cash').close()}
            >
              <IconX size={18} stroke={iconStroke}/>
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('cash_register.opening_balance')} ({currency})
              </label>
              <input
                ref={openingBalanceRef}
                type="number"
                step="0.01"
                min="0"
                className="w-full rounded-lg px-4 py-2 border border-restro-border-green bg-restro-gray dark:bg-black focus:outline-restro-border-green"
                placeholder="0.00"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                {t('cash_register.opening_notes')}
              </label>
              <textarea
                ref={openingNotesRef}
                rows={3}
                className="w-full rounded-lg px-4 py-2 border border-restro-border-green bg-restro-gray dark:bg-black focus:outline-restro-border-green"
                placeholder={t('cash_register.opening_notes_placeholder')}
              />
            </div>
          </div>

          <div className="modal-action">
            <button
              onClick={handleOpenCashRegister}
              className="w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white bg-restro-green hover:bg-restro-green-button-hover"
            >
              {t('cash_register.open_cash_register')}
            </button>
          </div>
        </div>
      </dialog>

      {/* Modal: Cierre de caja */}
      <dialog id="modal-close-cash" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-4xl border border-restro-border-green dark:rounded-2xl">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">💰 Cerrar Sesión de Caja</h3>
            <button 
              className="text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" 
              onClick={() => document.getElementById('modal-close-cash').close()}
            >
              <IconX size={18} stroke={iconStroke}/>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Conteo de denominaciones */}
            <div>
              <h4 className="font-semibold mb-3">{t('cash_register.count_denominations')}</h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {state.denominations.map((denomination, index) => (
                  <div key={denomination.value} className="flex items-center gap-3 p-2 rounded border border-restro-border-green">
                    <span className="w-16 text-sm font-medium">
                      {currency}{denomination.value}
                    </span>
                    <input
                      type="number"
                      min="0"
                      className="w-20 rounded px-2 py-1 border border-gray-300 text-sm"
                      placeholder="0"
                      onChange={(e) => updateDenomination(index, e.target.value)}
                    />
                    <span className="text-sm text-gray-500">
                      = {currency}{denomination.total.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Resumen */}
            <div>
              <h4 className="font-semibold mb-3">{t('cash_register.closing_summary')}</h4>
              <div className="space-y-3 p-4 rounded-lg bg-restro-gray">
                <div className="flex justify-between">
                  <span>{t('cash_register.expected_balance')}:</span>
                  <span className="font-medium">{currency}{state.expectedBalance.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('cash_register.counted_balance')}:</span>
                  <span className="font-medium">{currency}{state.closingBalance.toFixed(2)}</span>
                </div>
                <hr className="border-restro-border-green" />
                <div className="flex justify-between font-bold">
                  <span>{t('cash_register.difference')}:</span>
                  <span className={`${
                    (state.closingBalance - state.expectedBalance) >= 0 
                      ? 'text-green-600' 
                      : 'text-red-600'
                  }`}>
                    {currency}{(state.closingBalance - state.expectedBalance).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('cash_register.final_amount')} ({currency})
                </label>
                <input
                  ref={closingBalanceRef}
                  type="number"
                  step="0.01"
                  min="0"
                  value={state.closingBalance.toFixed(2)}
                  onChange={(e) => setState(prev => ({ ...prev, closingBalance: parseFloat(e.target.value) || 0 }))}
                  className="w-full rounded-lg px-4 py-2 border border-restro-border-green bg-white dark:bg-black focus:outline-restro-border-green"
                />
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('cash_register.closing_notes')}
                </label>
                <textarea
                  ref={closingNotesRef}
                  rows={3}
                  className="w-full rounded-lg px-4 py-2 border border-restro-border-green bg-white dark:bg-black focus:outline-restro-border-green"
                  placeholder={t('cash_register.closing_notes_placeholder')}
                />
              </div>
            </div>
          </div>

          <div className="modal-action">
            <button
              onClick={handleCloseCashRegister}
              className="w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white bg-restro-red hover:bg-red-500"
            >
              {t('cash_register.close_cash_register')}
            </button>
          </div>
        </div>
      </dialog>

      {/* Modal: Cierre de Día */}
      <dialog id="modal-day-closure" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-2xl border border-restro-border-green dark:rounded-2xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-xl text-purple-700 dark:text-purple-300">🌅 Cierre de Día - Reporte Final</h3>
            <button 
              className="text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" 
              onClick={() => document.getElementById('modal-day-closure').close()}
            >
              <IconX size={18} stroke={iconStroke}/>
            </button>
          </div>

          <div className="space-y-6">
            {/* Resumen del día */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 border border-purple-200 dark:border-purple-700">
              <h4 className="font-bold text-lg mb-4 text-purple-800 dark:text-purple-200">
                📊 Resumen del Día - {new Date().toLocaleDateString()}
              </h4>
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>💰 Ventas Totales:</span>
                    <span className="font-bold text-green-600">{currency}0.00</span>
                  </div>
                  <div className="flex justify-between">
                    <span>🧾 Órdenes Procesadas:</span>
                    <span className="font-bold">0</span>
                  </div>
                  <div className="flex justify-between">
                    <span>👥 Clientes Atendidos:</span>
                    <span className="font-bold">0</span>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>💳 Pagos con Tarjeta:</span>
                    <span className="font-bold">{currency}0.00</span>
                  </div>
                  <div className="flex justify-between">
                    <span>💵 Pagos en Efectivo:</span>
                    <span className="font-bold">{currency}0.00</span>
                  </div>
                  <div className="flex justify-between">
                    <span>🏦 Balance Final:</span>
                    <span className="font-bold text-blue-600">{currency}0.00</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Acciones de cierre */}
            <div className="space-y-4">
              <h4 className="font-bold text-lg">🔧 Acciones de Cierre</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <button className="p-4 rounded-lg border border-green-300 bg-green-50 hover:bg-green-100 transition text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-600 flex items-center justify-center">
                      <IconPrinter size={20} stroke={iconStroke} className="text-white" />
                    </div>
                    <div>
                      <h5 className="font-semibold text-green-800">Imprimir Reporte</h5>
                      <p className="text-sm text-green-600">Reporte completo del día</p>
                    </div>
                  </div>
                </button>

                <button className="p-4 rounded-lg border border-blue-300 bg-blue-50 hover:bg-blue-100 transition text-left">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center">
                      <IconReportMoney size={20} stroke={iconStroke} className="text-white" />
                    </div>
                    <div>
                      <h5 className="font-semibold text-blue-800">Exportar Datos</h5>
                      <p className="text-sm text-blue-600">Excel/PDF del día</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Notas del cierre */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                📝 Notas del Cierre de Día
              </label>
              <textarea
                id="day-closing-notes"
                rows={3}
                className="w-full rounded-lg px-4 py-2 border border-restro-border-green bg-white dark:bg-black focus:outline-restro-border-green"
                placeholder="Observaciones, incidencias o notas importantes del día..."
              />
            </div>

            {/* Advertencia */}
            <div className="p-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700">
              <div className="flex items-center gap-2 mb-2">
                <IconCalendarEvent size={20} stroke={iconStroke} className="text-yellow-600" />
                <h5 className="font-semibold text-yellow-800 dark:text-yellow-200">⚠️ Importante</h5>
              </div>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                El cierre de día cerrará automáticamente la caja actual y generará los reportes del día. 
                Esta acción no se puede deshacer.
              </p>
            </div>
          </div>

          <div className="modal-action mt-6">
            <form method="dialog" className="flex gap-3 w-full">
              <button className="btn flex-1 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700">
                Cancelar
              </button>
              <button 
                type="button"
                onClick={handleCloseDayAll}
                className="btn flex-1 bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 text-white border-none font-bold"
              >
                🌅 CERRAR DÍA COMPLETO
              </button>
            </form>
          </div>
        </div>
      </dialog>
    </Page>
  );
}
