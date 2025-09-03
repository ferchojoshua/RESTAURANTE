import React, { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Page from "../components/Page";
import { SCOPES } from "../config/scopes";
import {
  cancelKitchenOrder,
  completeKitchenOrder,
  getCompleteOrderPaymentSummary,
  getInvoiceIdFromOrderId,
  getOrders,
  getOrdersInit,
  payAndCompleteKitchenOrder,
  updateKitchenOrderItemStatus,
  forceUpdateCompletedOrders,
  ultraForceUpdateCompletedOrders,
} from "../controllers/orders.controller";
import {
  getOrderItemsForSplit,
  createSplitBill,
  getSplitBillsByOrder,
  paySplitBill,
  deleteSplitBill
} from "../controllers/split_bill.controller";
import { printToUSB } from "../controllers/usb_printer.controller";
import { getPrinterStations } from "../controllers/printer_routing.controller";
import { toast } from "react-hot-toast";
import {
  IconArmchair,
  IconBoxSeam,
  IconCash,
  IconCheck,
  IconChecks,
  IconClock,
  IconDotsVertical,
  IconExternalLink,
  IconMinus,
  IconPlus,
  IconReceipt,
  IconRefresh,
  IconSeparator,
  IconStars,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { FRONTEND_DOMAIN, VITE_BACKEND_SOCKET_IO, iconStroke } from "../config/config";
import { CURRENCIES } from "../config/currencies.config";
import { PAYMENT_ICONS } from "../config/payment_icons";
import { setDetailsForReceiptPrint } from "../helpers/ReceiptHelper";

import { SocketContext } from "../contexts/SocketContext";
import { initSocket } from "../utils/socket";
import { textToSpeech } from "../utils/textToSpeech";
import { getUserDetailsInLocalStorage } from "../helpers/UserDetails";
import QRCode from "qrcode"
import { getQRMenuLink } from "../helpers/QRMenuHelper";
import { useTheme } from "../contexts/ThemeContext";
import clsx from "clsx";

export default function OrdersPage() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  
  // Función para generar el HTML del recibo directamente
  const generateReceiptHTML = () => {
    const { storeSettings } = state;
    const order = state.summaryOrders[0];
    
    if (!order || !storeSettings) {
      throw new Error('Datos del pedido o configuración de la tienda no disponibles');
    }

    // Determinar si es para llevar
    const isTakeaway = order.delivery_type && (
      order.delivery_type.toLowerCase().includes('takeaway') || 
      order.delivery_type.toLowerCase().includes('pickup') ||
      order.delivery_type.toLowerCase().includes('llevar')
    );

    // Generar el HTML del recibo
    const receiptHTML = `
      <div class="receipt-container">
        <div class="store-info">
          ${storeSettings.store_image ? `<img src="${storeSettings.store_image}" alt="Logo" style="max-width: 100px; max-height: 60px; margin: 0 auto 10px; display: block;">` : ''}
          <h2 style="text-align: center; margin: 0 0 5px; font-size: 24px; font-weight: bold;">${storeSettings.store_name || 'Restaurante'}</h2>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">${storeSettings.store_address || ''}</p>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">Tel: ${storeSettings.store_phone || ''}</p>
          <p style="text-align: center; margin: 0 0 10px; font-size: 16px;">Email: ${storeSettings.store_email || ''}</p>
        </div>
        
        ${isTakeaway ? `
        <div style="background: #000; color: #fff; padding: 15px; margin: 15px 0; text-align: center; border: 3px solid #000;">
          <h1 style="font-size: 32px; font-weight: bold; margin: 0;">
            🥡 PARA LLEVAR 🥡
          </h1>
        </div>
        ` : ''}
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="transaction-info">
          <p style="margin: 5px 0; font-size: 12px;"><strong>Factura No:</strong> ${order.invoice_id || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Fecha y Hora:</strong> ${new Date().toLocaleString('es-ES')}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cajero(a):</strong> ${order.cashier_name || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Atendido por:</strong> ${order.waiter_name || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cliente:</strong> ${order.customer_name || 'Consumidor Final'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Mesa:</strong> ${order.table_title || 'N/A'}</p>
          
          <div class="separator" style="border-top: 1px dashed #ccc; margin: 8px 0;"></div>
          <p style="margin: 5px 0; font-size: 16px; font-weight: bold; text-align: center;"><strong>SALDO ANTERIOR: C$${parseFloat(order.previous_balance || 0).toFixed(2)}</strong></p>
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="items-section">
          <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 5px; font-size: 12px;">
            <span>CANT.</span>
            <span>DESCRIPCIÓN</span>
            <span>TOTAL</span>
          </div>
          ${order.items.map(item => `
            <div class="product-item" style="margin-bottom: 8px; font-size: 12px;">
              <div style="display: flex; justify-content: space-between;">
                <span class="quantity" style="font-weight: bold;">${item.quantity}x</span>
                <span class="product-name" style="flex: 1; margin: 0 10px;">${item.item_title || item.name}</span>
                <span class="price" style="font-weight: bold;">C$${parseFloat(item.price).toFixed(2)}</span>
              </div>
              ${item.variant_title ? `<div class="product-variant" style="margin-left: 20px; font-size: 11px; color: #666;">${item.variant_title}</div>` : ''}
              ${item.addons && item.addons.length > 0 ? `
                <div class="product-addons" style="margin-left: 20px; font-size: 11px; color: #666;">
                  ${item.addons.map(addon => `+ ${addon.name}`).join(', ')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="totals-section">
          <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 12px;">
            <span>SUBTOTAL:</span>
            <span>C$${parseFloat(order.subtotal).toFixed(2)}</span>
          </div>
          ${parseFloat(order.taxTotal) > 0 ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 12px;">
              <span>IMPUESTOS:</span>
              <span>C$${parseFloat(order.taxTotal).toFixed(2)}</span>
            </div>
          ` : ''}
          ${parseFloat(order.serviceChargeTotal) > 0 ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 12px;">
              <span>SERVICIO:</span>
              <span>C$${parseFloat(order.serviceChargeTotal).toFixed(2)}</span>
            </div>
          ` : ''}
          <div class="total-row" style="display: flex; justify-content: space-between; margin: 5px 0; font-size: 14px; font-weight: bold; border-top: 1px solid #000; padding-top: 5px;">
            <span>TOTAL:</span>
            <span>C$${parseFloat(order.total).toFixed(2)}</span>
          </div>
          ${state.isCashPayment ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 12px;">
              <span>Recibido:</span>
              <span>C$${parseFloat(state.cashReceived).toFixed(2)}</span>
            </div>
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 12px;">
              <span>Cambio:</span>
              <span>C$${parseFloat(state.cashChange).toFixed(2)}</span>
            </div>
          ` : ''}
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="footer" style="text-align: center; font-size: 11px; color: #666;">
          <p style="margin: 5px 0;">¡Gracias por su visita!</p>
          <p style="margin: 5px 0;">Esperamos verle pronto</p>
          <p style="margin: 5px 0;">${storeSettings.store_name || 'Restaurante'}</p>
          <p style="margin: 5px 0; font-size: 10px;">Este es un comprobante de venta</p>
        </div>
      </div>
    `;

    return receiptHTML;
  };

  // Función para generar el HTML del recibo de split bill directamente
  const generateSplitBillReceiptHTML = (splitBill, paymentTypeId, invoiceId) => {
    const { storeSettings } = state;
    const order = state.order;
    const paymentType = paymentTypes.find(pt => pt.id == paymentTypeId);
    const paymentMethodText = paymentType?.title || 'Efectivo';
    
    if (!splitBill || !storeSettings) {
      throw new Error('Datos del split bill o configuración de la tienda no disponibles');
    }

    // Generar el HTML del recibo de split bill
    const receiptHTML = `
      <div class="receipt-container">
        <div class="store-info">
          ${storeSettings.store_image ? `<img src="${storeSettings.store_image}" alt="Logo" style="max-width: 100px; max-height: 60px; margin: 0 auto 10px; display: block;">` : ''}
          <h2 style="text-align: center; margin: 0 0 5px; font-size: 24px; font-weight: bold;">${storeSettings.store_name || 'Restaurante'}</h2>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">${storeSettings.store_address || ''}</p>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">Tel: ${storeSettings.store_phone || ''}</p>
          <p style="text-align: center; margin: 0 0 10px; font-size: 16px;">Email: ${storeSettings.store_email || ''}</p>
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="transaction-info">
          <p style="margin: 5px 0; font-size: 12px;"><strong>CUENTA SEPARADA:</strong> ${splitBill.split_name}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Factura No:</strong> ${invoiceId || `SPLIT-${splitBill.id}`}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Fecha y Hora:</strong> ${new Date().toLocaleString('es-ES')}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cajero(a):</strong> ${getUserDetailsInLocalStorage()?.name || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Atendido por:</strong> ${order?.waiter_name || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cliente:</strong> ${order?.customer_name || 'Consumidor Final'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Mesa:</strong> ${order?.table_title || 'N/A'}</p>
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="items-section">
          <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 5px; font-size: 12px;">
            <span>CANT.</span>
            <span>DESCRIPCIÓN</span>
            <span>TOTAL</span>
          </div>
          ${splitBill.items.map(item => `
            <div class="product-item" style="margin-bottom: 8px; font-size: 12px;">
              <div style="display: flex; justify-content: space-between;">
                <span class="quantity" style="font-weight: bold;">${item.quantity}x</span>
                <span class="product-name" style="flex: 1; margin: 0 10px;">${item.item_title || item.name}</span>
                <span class="price" style="font-weight: bold;">C$${parseFloat(item.price).toFixed(2)}</span>
              </div>
              ${item.variant_title ? `<div class="product-variant" style="margin-left: 20px; font-size: 11px; color: #666;">${item.variant_title}</div>` : ''}
              ${item.addons && item.addons.length > 0 ? `
                <div class="product-addons" style="margin-left: 20px; font-size: 11px; color: #666;">
                  ${item.addons.map(addon => `+ ${addon.name}`).join(', ')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="totals-section">
          <div class="total-row" style="display: flex; justify-content: space-between; margin: 5px 0; font-size: 20px; font-weight: bold; border-top: 1px solid #000; padding-top: 5px;">
            <span>TOTAL:</span>
            <span>C$${parseFloat(splitBill.total_amount).toFixed(2)}</span>
          </div>
          ${state.isCashPayment ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 16px;">
              <span>Recibido:</span>
              <span>C$${parseFloat(state.paymentAmountReceived || splitBill.total_amount).toFixed(2)}</span>
            </div>
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 16px;">
              <span>Cambio:</span>
              <span>C$${parseFloat(state.paymentChange || 0).toFixed(2)}</span>
            </div>
          ` : ''}
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="footer" style="text-align: center; font-size: 11px; color: #666;">
          <p style="margin: 5px 0;">¡Gracias por su visita!</p>
          <p style="margin: 5px 0;">Esperamos verle pronto</p>
          <p style="margin: 5px 0;">${storeSettings.store_name || 'Restaurante'}</p>
          <p style="margin: 5px 0; font-size: 10px;">Este es un comprobante de venta</p>
        </div>
      </div>
    `;

    return receiptHTML;
  };

  // Función para generar el HTML del recibo de impresión directa
  const generatePrintReceiptHTML = (orderData) => {
    const { storeSettings } = state;
    const { subtotal, taxTotal, serviceChargeTotal, total, orders: ordersArr } = orderData;
    
    if (!orderData || !storeSettings) {
      throw new Error('Datos del pedido o configuración de la tienda no disponibles');
    }

    // Determinar si es para llevar del primer pedido
    const deliveryType = ordersArr[0]?.delivery_type;
    const isTakeaway = deliveryType && (
      deliveryType.toLowerCase().includes('takeaway') || 
      deliveryType.toLowerCase().includes('pickup') ||
      deliveryType.toLowerCase().includes('llevar')
    );

    // Procesar los items de todos los pedidos
    const allItems = [];
    ordersArr.forEach(order => {
      order.items.forEach(item => {
        allItems.push({
          quantity: item.quantity,
          item_title: item.item_title,
          price: item.price,
          variant_title: item.variant_title,
          addons: item.addons || []
        });
      });
    });

    // Generar el HTML del recibo
    const receiptHTML = `
      <div class="receipt-container">
        <div class="store-info">
          ${storeSettings.store_image ? `<img src="${storeSettings.store_image}" alt="Logo" style="max-width: 100px; max-height: 60px; margin: 0 auto 10px; display: block;">` : ''}
          <h2 style="text-align: center; margin: 0 0 5px; font-size: 24px; font-weight: bold;">${storeSettings.store_name || 'Restaurante'}</h2>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">${storeSettings.store_address || ''}</p>
          <p style="text-align: center; margin: 0 0 3px; font-size: 16px;">Tel: ${storeSettings.store_phone || ''}</p>
          <p style="text-align: center; margin: 0 0 10px; font-size: 16px;">Email: ${storeSettings.store_email || ''}</p>
        </div>
        
        ${isTakeaway ? `
        <div style="background: #000; color: #fff; padding: 15px; margin: 15px 0; text-align: center; border: 3px solid #000;">
          <h1 style="font-size: 32px; font-weight: bold; margin: 0;">
            🥡 PARA LLEVAR 🥡
          </h1>
        </div>
        ` : ''}
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="transaction-info">
          <p style="margin: 5px 0; font-size: 12px;"><strong>Fecha y Hora:</strong> ${new Date().toLocaleString('es-ES')}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cajero(a):</strong> ${getUserDetailsInLocalStorage()?.name || 'N/A'}</p>
          <p style="margin: 5px 0; font-size: 12px;"><strong>Cliente:</strong> ${ordersArr[0]?.customer_name || 'Consumidor Final'}</p>
          
          <div class="separator" style="border-top: 1px dashed #ccc; margin: 8px 0;"></div>
          <p style="margin: 5px 0; font-size: 16px; font-weight: bold; text-align: center;"><strong>SALDO ANTERIOR: C$${parseFloat(ordersArr[0]?.previous_balance || 0).toFixed(2)}</strong></p>
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="items-section">
          <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 5px; font-size: 12px;">
            <span>CANT.</span>
            <span>DESCRIPCIÓN</span>
            <span>TOTAL</span>
          </div>
          ${allItems.map(item => `
            <div class="product-item" style="margin-bottom: 8px; font-size: 12px;">
              <div style="display: flex; justify-content: space-between;">
                <span class="quantity" style="font-weight: bold;">${item.quantity}x</span>
                <span class="product-name" style="flex: 1; margin: 0 10px;">${item.item_title}</span>
                <span class="price" style="font-weight: bold;">C$${parseFloat(item.price).toFixed(2)}</span>
              </div>
              ${item.variant_title ? `<div class="product-variant" style="margin-left: 20px; font-size: 11px; color: #666;">${item.variant_title}</div>` : ''}
              ${item.addons && item.addons.length > 0 ? `
                <div class="product-addons" style="margin-left: 20px; font-size: 11px; color: #666;">
                  ${item.addons.map(addon => `+ ${addon.name}`).join(', ')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="totals-section">
          <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 16px;">
            <span>SUBTOTAL:</span>
            <span>C$${parseFloat(subtotal).toFixed(2)}</span>
          </div>
          ${parseFloat(taxTotal) > 0 ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 16px;">
              <span>IMPUESTOS:</span>
              <span>C$${parseFloat(taxTotal).toFixed(2)}</span>
            </div>
          ` : ''}
          ${parseFloat(serviceChargeTotal) > 0 ? `
            <div class="total-row" style="display: flex; justify-content: space-between; margin: 3px 0; font-size: 16px;">
              <span>SERVICIO:</span>
              <span>C$${parseFloat(serviceChargeTotal).toFixed(2)}</span>
            </div>
          ` : ''}
          <div class="total-row" style="display: flex; justify-content: space-between; margin: 5px 0; font-size: 20px; font-weight: bold; border-top: 1px solid #000; padding-top: 5px;">
            <span>TOTAL:</span>
            <span>C$${parseFloat(total).toFixed(2)}</span>
          </div>
        </div>
        
        <div class="separator" style="border-top: 1px dashed #000; margin: 10px 0;"></div>
        
        <div class="footer" style="text-align: center; font-size: 11px; color: #666;">
          <p style="margin: 5px 0;">¡Gracias por su visita!</p>
          <p style="margin: 5px 0;">Esperamos verle pronto</p>
          <p style="margin: 5px 0;">${storeSettings.store_name || 'Restaurante'}</p>
          <p style="margin: 5px 0; font-size: 10px;">Este es un comprobante de venta</p>
        </div>
      </div>
    `;

    return receiptHTML;
  };

  const printReceiptRef = useRef();
  const user = getUserDetailsInLocalStorage();
  const { socket, isSocketConnected } = useContext(SocketContext);
  
  // 🔐 VERIFICAR PERMISOS DEL USUARIO
  const userScopes = user?.scope ? user.scope.split(',') : [];
  const canProcessPayments = userScopes.includes(SCOPES.POS_PAYMENT) || 
                            userScopes.includes(SCOPES.CASHIER) || 
                            user?.role === 'admin';
  const canCancelOrders = userScopes.includes(SCOPES.POS_PAYMENT) || 
                         userScopes.includes(SCOPES.CASHIER) || 
                         user?.role === 'admin';
  const isKitchenOnly = userScopes.includes(SCOPES.KITCHEN) && 
                       !userScopes.includes(SCOPES.POS_PAYMENT) && 
                       !userScopes.includes(SCOPES.CASHIER) && 
                       user?.role !== 'admin';

  const [state, setState] = useState({
    kitchenOrders: [],
    printSettings: null,
    storeSettings: null,
    paymentTypes: [],
    stations: [], // Estaciones de impresora
    isLoading: true,

    cancelOrderIds: [],
    completeOrderIds: [],
    completeTokenIds: "",

    currency: null,

    summaryNetTotal: 0,
    summaryTaxTotal: 0,
    summaryServiceChargeTotal:0,
    summaryTotal: 0,
    summaryOrders: [],
    order: null,

    selectedPaymentType: null,

    feedbackInvoiceId: null,
    feedbackCustomerId: null,
    feedbackQRCode: null,

    // Split bill state
    splitBillOrderIds: [],
    splitBillItems: [],
    splitBillCurrentSplit: {
      splitName: '',
      items: [],
      netAmount: 0,
      taxAmount: 0,
      serviceChargeAmount: 0,
      totalAmount: 0
    },
    splitBills: [],
    selectedSplitBillId: null,
    selectedSplitBill: null,
    paymentAmountReceived: '',
    paymentChange: 0,
  });

  useEffect(() => {
    _init();
    _initSocket();
    _loadPrinterStations(); // Cargar estaciones de impresora

    return () => {
      // socket.disconnect()
      socket.off('new_order')
      socket.off('order_update')
    }
  }, []);
  
  // Cargar estaciones de impresora
  const _loadPrinterStations = async () => {
    try {
      console.log("🖨️ === CARGANDO ESTACIONES DE IMPRESORA ===");
      const response = await getPrinterStations();
      console.log("🖨️ Respuesta completa de API:", response);
      
      if (response.data && response.data.stations) {
        console.log("🖨️ ✅ Estaciones cargadas correctamente:", response.data.stations.length);
        console.log("🖨️ Detalle de estaciones:");
        response.data.stations.forEach((station, i) => {
          console.log(`   ${i + 1}. ${station.station_name} (${station.station_type}) - USB: '${station.usb_printer_name}' - Default: ${station.is_default}`);
        });
        
        setState(prev => ({
          ...prev,
          stations: response.data.stations
        }));
      } else {
        console.log("🖨️ ⚠️ No se encontraron estaciones en la respuesta");
      }
    } catch (error) {
      console.error("❌ Error al cargar estaciones de impresora:", error);
    }
  };

  const {
    kitchenOrders,
    printSettings,
    storeSettings,
    paymentTypes,
    isLoading,
    currency,
  } = state;

  const _init = async () => {
    try {
      const [ordersResponse, ordersInitResponse] = await Promise.all([
        getOrders(),
        getOrdersInit(),
      ]);

      if (ordersResponse.status == 200 && ordersInitResponse.status == 200) {
        const orders = ordersResponse?.data || [];
        const ordersInit = ordersInitResponse.data;

        const currency = CURRENCIES.find(
          (c) => c.cc == ordersInit?.storeSettings?.currency
        );

        setState({
          ...state,
          kitchenOrders: orders,
          printSettings: ordersInit.printSettings || {},
          storeSettings: ordersInit.storeSettings || {},
          paymentTypes: ordersInit.paymentTypes || {},
          currency: currency?.symbol,
          isLoading: false,
        });
      }
    } catch (error) {
      console.error(error);
      toast.dismiss();
      toast.error("Error loading orders! Please try later!");

      setState({
        ...state,
        isLoading: false,
      });
    }
  };

  const refreshOrders = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getOrders();
      toast.dismiss();
      if (res.status == 200) {
        toast.success(t('orders.orders_loaded'));
        setState({
          ...state,
          kitchenOrders: res.data,
          isLoading: false,
        });
      }
    } catch (error) {
      const message =
        error.response.data.message ||
        "Error loading orders! Please try later!";
      console.error(error);
      toast.dismiss();
      toast.error(message);
      setState({
        ...state,
        isLoading: false,
      });
    }
  };

  // NUEVA FUNCIÓN AGRESIVA - Forzar actualización de órdenes completadas
  const handleForceUpdateCompletedOrders = async () => {
    try {
      toast.loading("Forzando actualización de órdenes...");
      const res = await forceUpdateCompletedOrders();
      toast.dismiss();
      if (res.status == 200) {
        toast.success(`✅ ${res.data.message}`);
        await refreshOrders(); // Recargar órdenes después de la actualización
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error forzando actualización!";
      console.error(error);
      toast.dismiss();
      toast.error(message);
    }
  };

  // FUNCIÓN ULTRA AGRESIVA - Forzar actualización ULTRA de órdenes completadas
  const handleUltraForceUpdateCompletedOrders = async () => {
    try {
      toast.loading("🔥 Forzando actualización ULTRA de órdenes...");
      const res = await ultraForceUpdateCompletedOrders();
      toast.dismiss();
      if (res.status == 200) {
        toast.success(`🔥 ${res.data.message}`);
        await refreshOrders(); // Recargar órdenes después de la actualización
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error forzando actualización ULTRA!";
      console.error(error);
      toast.dismiss();
      toast.error(message);
    }
  };

  const _initSocket = () => {
    const audio = new Audio("/new_order_sound.mp3");
    if (isSocketConnected) {
      socket.emit("authenticate", user.tenant_id);
      socket.on("new_order", (payload) => {
        console.log(payload);
        // textToSpeech(`New order received, token number: ${payload}`)
        audio.play();
        refreshOrders();
      });

      socket.on("order_update", () => {
        console.log("Order update");
        refreshOrders();
      });
    } else {
      initSocket();
      socket.emit("authenticate", user.tenant_id);
      socket.on("new_order", (payload) => {
        console.log(payload);
        // textToSpeech(`New order received, token number: ${payload}`);
        audio.play();
        refreshOrders();
      });

      socket.on("order_update", () => {
        console.log("Order update");
        refreshOrders();
      });
    }
  };

  const sendOrderUpdateEvent = () => {
    const user = getUserDetailsInLocalStorage();

    if (isSocketConnected) {
      socket.emit("order_update_backend", {}, user.tenant_id);
    } else {
      // Handle disconnected state (optional)
      initSocket();
      socket.emit("order_update_backend", {}, user.tenant_id);
    }
  };

  if (state.isLoading) {
    return <Page>{t('orders.loading_message')}</Page>;
  }

  const btnChangeOrderItemStatus = async (orderItemId, status) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await updateKitchenOrderItemStatus(orderItemId, status);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-item-status-update").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowCancelOrderModal = (orderIds) => {
    setState({
      ...state,
      cancelOrderIds: orderIds,
    });
    document.getElementById("modal-order-cancel").showModal();
  };
  const btnCancelOrder = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await cancelKitchenOrder(state.cancelOrderIds);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-cancel").close();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowCompleteOrderModal = (orderIds) => {
    setState({
      ...state,
      completeOrderIds: orderIds,
    });
    document.getElementById("modal-order-complete").showModal();
  };
  const btnCompleteOrder = async () => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await completeKitchenOrder(state.completeOrderIds);
      toast.dismiss();
      if (res.status == 200) {
        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-complete").close();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnShowPayAndComplete = async (orderIds, order) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getCompleteOrderPaymentSummary(orderIds);
      toast.dismiss();

      if (res.status == 200) {
        const { subtotal, taxTotal, serviceChargeTotal, total, orders } = res.data;


        const tokenNoArray = orders.map(o=>o.token_no);
        const tokens = tokenNoArray.join(",");

        setState({
          ...state,
          summaryNetTotal: subtotal,
          summaryTaxTotal: taxTotal,
          summaryServiceChargeTotal:serviceChargeTotal,
          summaryTotal: total,
          summaryOrders: orders,
          completeOrderIds: orderIds,
          completeTokenIds: tokens,
          order: order,
        });

        document.getElementById("modal-order-summary-complete").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };
  const btnPayAndComplete = async () => {
    const isPrintReceipt = printReceiptRef.current.checked || false;

    if(!state.selectedPaymentType) {
      return toast.error(t('orders.select_payment_method'));
    }

    // Validar pago en efectivo
    if(state.isCashPayment) {
      if(!state.cashReceived || parseFloat(state.cashReceived) < state.summaryTotal) {
        return toast.error('💵 El efectivo recibido es insuficiente para completar el pago');
      }
    }
    try {
      toast.loading(t('orders.loading_message'));
      const res = await payAndCompleteKitchenOrder(
        state.completeOrderIds,
        state.summaryNetTotal,
        state.summaryTaxTotal,
        state.summaryServiceChargeTotal,
        state.summaryTotal,
        state.selectedPaymentType,
      );
      toast.dismiss();
      if (res.status == 200) {
        const invoiceId = res.data?.invoiceId || null;
        const customerId = res.data?.customerId || null;

        sendOrderUpdateEvent();
        await refreshOrders();
        toast.success(res.data.message);
        document.getElementById("modal-order-summary-complete").close();

        if (isPrintReceipt) {
          const { table_id, table_title, floor } = state.order;

          const orders = [];
          const orderIds = state.completeOrderIds.join(", ");
          const user = getUserDetailsInLocalStorage();

          for (const o of state.summaryOrders) {
            const items = o.items;
            items.forEach((i) => {
              const variant = i.variant_id
                ? {
                    id: i.variant_id,
                    title: i.variant_title,
                    price: i.variant_price,
                  }
                : null;
              orders.push({
                ...i,
                title: i.item_title,
                addons_ids:
                  i?.addons?.length > 0 ? i?.addons?.map((a) => a.id) : [],
                variant: variant,
              });
            });
          }

          const {
            customer_id,
            customer_type,
            customer_name,
            date,
            delivery_type,
          } = state.summaryOrders[0];

          const paymentType = paymentTypes.find((v)=>v.id == state.selectedPaymentType);
          let paymentMethodText;
          if(paymentType) {
            paymentMethodText = paymentType.title;
          }

          setDetailsForReceiptPrint({
            cartItems: orders,
            deliveryType: delivery_type,
            customerType: customer_type,
            customer: { id: customer_id, name: customer_name },
            tableId: table_id,
            tableTitle: table_title,
            currency,
            storeSettings,
            printSettings,
            itemsTotal: state.summaryNetTotal,
            taxTotal: state.summaryTaxTotal,
            serviceChargeTotal: state.summaryServiceChargeTotal,
            payableTotal: state.summaryTotal,
            tokenNo: state.completeTokenIds,
            orderId: orderIds,
            paymentMethod: paymentMethodText,
            invoiceId,
            cashierName: user?.name,
            waiterName: state.summaryOrders[0]?.waiter_name,
            isCashPayment: state.isCashPayment,
            cashReceived: state.cashReceived,
            cashChange: state.cashChange,
            discount: 0, // Placeholder for discount functionality
          });

          // Obtener la estación de impresión de tipo 'receipt' marcada como default
          const receiptStation = state.stations?.find(s => s.station_type === 'receipt' && s.is_default) || 
                               state.stations?.find(s => s.station_type === 'receipt');
          
          console.log("🖨️ === DIAGNÓSTICO DE IMPRESIÓN DESDE CELULAR ===");
          console.log("🖨️ Total estaciones disponibles:", state.stations?.length || 0);
          console.log("🖨️ Todas las estaciones:", state.stations);
          console.log("🖨️ Estación de recibos seleccionada:", receiptStation);
          console.log("🖨️ Tipo de conexión:", receiptStation?.connection_type);
          console.log("🖨️ Nombre impresora USB:", receiptStation?.usb_printer_name);
          console.log("🖨️ Es default:", receiptStation?.is_default);
          
                      // SISTEMA AUTOMÁTICO INTELIGENTE - SIN HARDCODEO
            console.log("🤖 Iniciando impresión automática inteligente...");
            
            try {
              // Generar el contenido HTML del recibo
              const receiptContent = generateReceiptHTML();
              
              // ENVIAR AL BACKEND PARA IMPRESIÓN AUTOMÁTICA SIEMPRE
              console.log("🚀 Enviando al backend para selección automática de impresora...");
              console.log("📋 Estación configurada:", receiptStation?.station_name || 'Ninguna');
              console.log("🖨️ Impresora configurada:", receiptStation?.usb_printer_name || 'Selección automática');
              
              toast.loading("Procesando impresión automática...");
              
              // El backend SIEMPRE seleccionará automáticamente la mejor impresora
                const printResult = await printToUSB(
                receiptStation?.usb_printer_name || null, // Usar configurada o auto-selección
                  receiptContent,
                  { 
                  paperWidth: receiptStation?.paper_width || 80,
                  fontSize: receiptStation?.font_size || 'medium',
                  autoSelect: !receiptStation?.usb_printer_name // Auto-select si no hay configurada
                  }
                );
                
                toast.dismiss();
                if (printResult.success) {
              toast.success(`✅ Impresión automática exitosa`);
                } else {
              toast.error(printResult.error || 'Error en impresión automática');
                }
          } catch (error) {
                toast.dismiss();
            toast.error(`Error: ${error.message}`);
            console.error("❌ Error en impresión automática:", error);
            }
          } else {
            // FORZAR BACKEND SIEMPRE - NUNCA MÁS NAVEGADOR DESDE MÓVIL
            console.log("🖨️ FORZANDO impresión por backend (sin modal del navegador)");
            if (!receiptStation) {
              console.warn("⚠️ No se encontró ninguna estación de tipo 'receipt' - usando impresora por defecto");
            } else if (receiptStation.connection_type !== 'usb') {
              console.warn("⚠️ La estación de recibos no es de tipo USB:", receiptStation.connection_type);
            } else if (!receiptStation.usb_printer_name) {
              console.warn("⚠️ La estación USB no tiene nombre de impresora configurado");
            }
            
            try {
              // Generar el contenido HTML del recibo directamente
              const receiptContent = generateReceiptHTML();
              
                          // SOLO usar impresora configurada - NO fallbacks hardcodeados
            const printerName = receiptStation?.usb_printer_name;
              
              console.log("🖨️ Imprimiendo en impresora:", printerName);
              toast.loading(`Imprimiendo en ${printerName}...`);
              
              // FORZAR BACKEND - NUNCA NAVEGADOR
              const printResult = await printToUSB(
                printerName, 
                receiptContent,
                { 
                  paperWidth: receiptStation?.paper_width || 80,
                  fontSize: receiptStation?.font_size || 'medium'
                }
              );
              
              toast.dismiss();
              if (printResult.success) {
                toast.success(`Impresión enviada a ${printerName}`);
              } else {
                toast.error(printResult.error || 'Error de impresión');
              }
            } catch (printError) {
              toast.dismiss();
              console.error("❌ Error de impresión forzada:", printError);
              toast.error('Error al imprimir: ' + printError.message);
            }
          }
        }



        // Feedback
        const link = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${invoiceId}${customerId?`&_cref=${customerId}`:''}`

        const qrDataURL = await QRCode.toDataURL(link, {width: 1080});

        if(storeSettings?.is_feedback_enabled) {
          document.getElementById("modal-collect-feedback").showModal();
        }

        setState((prev)=>({...prev,
          selectedPaymentType: null,
          feedbackInvoiceId: invoiceId,
          feedbackCustomerId: customerId,
          feedbackQRCode: qrDataURL
        }));

      }catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnPrintReceipt = async (orderIdsArr, tokens) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getCompleteOrderPaymentSummary(orderIdsArr);
      toast.dismiss();

      if (res.status == 200) {
        const { subtotal, taxTotal, serviceChargeTotal, total, orders: ordersArr } = res.data;

        const orders = [];
        const orderIds = orderIdsArr.join(", ");

        for (const o of ordersArr) {
          const items = o.items;
          items.forEach((i) => {
            const variant = i.variant_id
              ? {
                  id: i.variant_id,
                  title: i.variant_title,
                  price: i.variant_price,
                }
              : null;
            orders.push({
              ...i,
              title: i.item_title,
              addons_ids:
                i?.addons?.length > 0 ? i?.addons?.map((a) => a.id) : [],
              variant: variant,
            });
          });
        }

        const {
          customer_id,
          customer_type,
          customer_name,
          date,
          delivery_type,
        } = ordersArr;

        setDetailsForReceiptPrint({
          cartItems: orders,
          deliveryType: delivery_type,
          customerType: customer_type,
          customer: { id: customer_id, name: customer_name },
          tableId: null,
          currency,
          storeSettings,
          printSettings,
          itemsTotal: subtotal,
          taxTotal: taxTotal,
          serviceChargeTotal:serviceChargeTotal,
          payableTotal: total,
          tokenNo: tokens,
          orderId: orderIds,
        });

        // Obtener la estación de impresión de tipo 'receipt' marcada como default
        const receiptStation = state.stations?.find(s => s.station_type === 'receipt' && s.is_default) || 
                             state.stations?.find(s => s.station_type === 'receipt');
        
        if (receiptStation?.connection_type === 'usb' && receiptStation?.usb_printer_name) {
          // Si hay una impresora USB configurada, imprimir directamente a ella
          try {
            // Generar el contenido HTML del recibo directamente
            const receiptContent = generatePrintReceiptHTML(res.data);
            
            // Llamar a la API para imprimir en la impresora USB
            toast.loading(`Imprimiendo en ${receiptStation.usb_printer_name}...`);
            
            try {
              // Llamar a la API de impresión USB
              const printResult = await printToUSB(
                receiptStation.usb_printer_name, 
                receiptContent,
                { 
                  paperWidth: receiptStation.paper_width || 80,
                  fontSize: receiptStation.font_size || 'medium'
                }
              );
              
              toast.dismiss();
              if (printResult.success) {
                toast.success(`Impresión enviada a ${receiptStation.usb_printer_name}`);
              } else {
                throw new Error(printResult.error || 'Error de impresión');
              }
            } catch (printError) {
              toast.dismiss();
              toast.error(`Error al imprimir: ${printError.message}`);
              console.error("Error de impresión USB:", printError);
              
              // NO MÁS FALLBACK AL NAVEGADOR - Solo mostrar error
              console.log("❌ Error de impresión - NO se usará navegador como fallback");
            }
          } catch (error) {
            console.error("Error al generar contenido del recibo:", error);
            toast.error("Error al generar recibo.");
            
            // NO MÁS FALLBACK AL NAVEGADOR - Solo mostrar error
            console.log("❌ Error al generar recibo - NO se usará navegador como fallback");
          }
        } else {
          // FORZAR BACKEND SIEMPRE - NUNCA MÁS NAVEGADOR DESDE MÓVIL
          console.log("🖨️ FORZANDO impresión por backend (sin modal del navegador)");
          
          try {
            // Generar el contenido HTML del recibo directamente
            const receiptContent = generatePrintReceiptHTML(res.data);
            
            // SIEMPRE usar selección automática del backend - NO hardcodear
            const printerName = receiptStation?.usb_printer_name || null;
            
            console.log("🖨️ Imprimiendo en impresora:", printerName || 'selección automática');
            toast.loading(`Imprimiendo en ${printerName || 'impresora automática'}...`);
            
            // FORZAR BACKEND - NUNCA NAVEGADOR
            const printResult = await printToUSB(
              printerName, 
              receiptContent,
              { 
                paperWidth: receiptStation?.paper_width || 80,
                fontSize: receiptStation?.font_size || 'medium',
                autoSelect: !printerName // Auto-select si no hay impresora configurada
              }
            );
            
            toast.dismiss();
            if (printResult.success) {
              toast.success(`Impresión enviada a ${printerName || 'impresora automática'}`);
            } else {
              toast.error(printResult.error || 'Error de impresión');
            }
          } catch (printError) {
            toast.dismiss();
            console.error("❌ Error de impresión forzada:", printError);
            toast.error('Error al imprimir: ' + printError.message);
          }
        }
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnCollectFeedback = async (orderIdsArr) => {
    try {
      toast.loading(t('orders.loading_message'));
      const res = await getInvoiceIdFromOrderId(orderIdsArr);
      toast.dismiss();

      if (res.status == 200) {
        const { invoiceId, customerId } = res.data;

        if(!invoiceId) {
          toast.error("Please finish the order to collect feedback!");
          return;
        }

        const link = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${invoiceId}${customerId?`&_cref=${customerId}`:''}`

        const qrDataURL = await QRCode.toDataURL(link, {width: 1080});

        setState({
          ...state,
          feedbackInvoiceId: invoiceId,
          feedbackCustomerId: customerId,
          feedbackQRCode: qrDataURL
        })

        document.getElementById("modal-collect-feedback").showModal();
      }
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        "Error processing your request, Please try later!";
      toast.dismiss();
      console.error(error);
      toast.error(message);
    }
  };

  const btnOpenFeedbackLink = () => {
    const a = document.createElement("a");
    a.href = getQRMenuLink(storeSettings?.unique_qr_code) + `/feedback?_ref=${state.feedbackInvoiceId}${state.feedbackCustomerId?`&_cref=${state.feedbackCustomerId}`:''}`;
    a.target = '_blank';
    a.click();
    a.remove();

    document.getElementById("modal-collect-feedback").close();
  };

  // Split Bill Functions
  const btnShowSplitBillModal = async (orderIds, order) => {
    try {
      toast.loading(t('orders.loading_split_items'));
      const response = await getOrderItemsForSplit(orderIds);
      
      if (response.status === 200) {
        toast.dismiss();
        setState(prev => ({
          ...prev,
          splitBillOrderIds: orderIds,
          splitBillItems: response.data.orderItems,
          order: order
        }));
        document.getElementById('modal-split-bill').showModal();
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('orders.error_loading_split_items');
      toast.error(message);
    }
  };

  const btnAddItemToSplit = (item, quantity) => {
    if (quantity > item.available_quantity) {
      toast.error(t('orders.quantity_exceeds_available'));
      return;
    }

    const newSplitItems = [...state.splitBillCurrentSplit.items];
    const existingIndex = newSplitItems.findIndex(si => si.orderItemId === item.order_item_id);
    
    if (existingIndex >= 0) {
      newSplitItems[existingIndex].quantity = quantity;
      if (quantity === 0) {
        newSplitItems.splice(existingIndex, 1);
      }
    } else if (quantity > 0) {
      newSplitItems.push({
        orderItemId: item.order_item_id,
        itemId: item.item_id,
        variantId: item.variant_id,
        quantity: quantity,
        unitPrice: item.price,
        totalPrice: item.price * quantity,
        taxRate: item.tax_rate || 0,
        taxType: item.tax_type || 'none',
        taxAmount: calculateItemTax(item.price * quantity, item.tax_rate, item.tax_type),
        itemTitle: item.item_title,
        variantTitle: item.variant_title,
        addons: item.addons,
        notes: item.notes
      });
    }

    // Recalcular totales
    const netAmount = newSplitItems.reduce((sum, item) => sum + item.totalPrice, 0);
    const taxAmount = newSplitItems.reduce((sum, item) => sum + item.taxAmount, 0);
    const serviceChargeAmount = storeSettings?.service_charge ? (netAmount * parseFloat(storeSettings.service_charge)) / 100 : 0;
    const totalAmount = netAmount + taxAmount + serviceChargeAmount;

    setState(prev => ({
      ...prev,
      splitBillCurrentSplit: {
        ...prev.splitBillCurrentSplit,
        items: newSplitItems,
        netAmount,
        taxAmount,
        serviceChargeAmount,
        totalAmount
      }
    }));
  };

  const calculateItemTax = (amount, taxRate, taxType) => {
    if (!taxRate || taxType === 'none') return 0;
    
    if (taxType === 'exclusive') {
      return (amount * taxRate) / 100;
    } else if (taxType === 'inclusive') {
      return amount - (amount * (100 / (100 + taxRate)));
    }
    return 0;
  };

  const btnCreateSplitBill = async () => {
    if (state.splitBillCurrentSplit.items.length === 0) {
      toast.error(t('orders.no_items_selected'));
      return;
    }

    // Auto-generar nombre si no se proporciona
    const autoName = state.splitBillCurrentSplit.splitName.trim() || `Cuenta #${Date.now().toString().slice(-4)}`;
    
    // Actualizar el nombre en el estado
    setState(prev => ({
      ...prev,
      splitBillCurrentSplit: {
        ...prev.splitBillCurrentSplit,
        splitName: autoName
      }
    }));

    try {
      toast.loading(t('orders.creating_split_bill'));
      
      const splitData = {
        splitName: autoName,
        splitNumber: 1, // Se incrementará automáticamente en el backend
        customerType: state.order.customer_type || 'WALKIN',
        customerId: state.order.customer_id,
        deliveryType: state.order.delivery_type || 'dinein',
        tableId: state.order.table_id,
        items: state.splitBillCurrentSplit.items,
        netAmount: state.splitBillCurrentSplit.netAmount,
        taxAmount: state.splitBillCurrentSplit.taxAmount,
        serviceChargeAmount: state.splitBillCurrentSplit.serviceChargeAmount,
        totalAmount: state.splitBillCurrentSplit.totalAmount,
        notes: ''
      };

      const response = await createSplitBill(state.splitBillOrderIds[0], splitData);
      
      if (response.status === 200) {
        toast.dismiss();
        toast.success(response.data.message);
        
        // Reset split form
        setState(prev => ({
          ...prev,
          splitBillCurrentSplit: {
            splitName: '',
            items: [],
            netAmount: 0,
            taxAmount: 0,
            serviceChargeAmount: 0,
            totalAmount: 0
          }
        }));
        
        // Close modal and refresh orders
        document.getElementById('modal-split-bill').close();
        refreshOrders();
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('orders.error_creating_split_bill');
      toast.error(message);
    }
  };

  const btnPaySplitBill = async (splitBillId, paymentTypeId) => {
    if (!paymentTypeId) {
      toast.error(t('orders.select_payment_method'));
      return;
    }

    // Validar monto recibido para efectivo
    const paymentType = paymentTypes.find(pt => pt.id == paymentTypeId);
    const isConscidered = paymentType?.title?.toLowerCase().includes('efectivo') || paymentType?.title?.toLowerCase().includes('cash');
    
    if (isConscidered) {
      const received = parseFloat(state.paymentAmountReceived) || 0;
      const total = parseFloat(state.selectedSplitBill?.total_amount) || 0;
      
      if (received < total) {
        toast.error(t('orders.insufficient_amount'));
        return;
      }
    }

    try {
      toast.loading(t('orders.processing_payment'));
      const response = await paySplitBill(
        splitBillId, 
        paymentTypeId, 
        state.paymentAmountReceived || null, 
        state.paymentChange || null
      );
      
      if (response.status === 200) {
        toast.dismiss();
        
        // Mostrar vuelto si es efectivo y hay vuelto
        if (state.paymentChange > 0) {
          toast.success(`${response.data.message}\n💰 Vuelto: ${currency}${state.paymentChange.toFixed(2)}`);
        } else {
          toast.success(response.data.message);
        }
        
        // 📄 GENERAR VOUCHER/RECIBO PARA LA SPLIT BILL
        const splitBillData = response.data.splitBillData || state.selectedSplitBill;
        await generateSplitBillReceipt(splitBillData, paymentTypeId, response.data.invoiceId);
        
        document.getElementById('modal-pay-split-bill').close();
        refreshOrders();
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('orders.error_processing_payment');
      toast.error(message);
    }
  };

  const btnDeleteSplitBill = async (splitBillId) => {
    const isConfirm = window.confirm(t('orders.confirm_delete_split_bill'));
    if (!isConfirm) return;

    try {
      toast.loading(t('orders.deleting_split_bill'));
      const response = await deleteSplitBill(splitBillId);
      
      if (response.status === 200) {
        toast.dismiss();
        toast.success(response.data.message);
        refreshOrders();
      }
    } catch (error) {
      toast.dismiss();
      const message = error?.response?.data?.message || t('orders.error_deleting_split_bill');
      toast.error(message);
    }
  };

  const btnShowPaySplitBillModal = (splitBill) => {
    setState(prev => ({
      ...prev,
      selectedSplitBillId: splitBill.id,
      selectedSplitBill: splitBill,
      paymentAmountReceived: '',
      paymentChange: 0,
      selectedPaymentType: ''
    }));
    document.getElementById('modal-pay-split-bill').showModal();
  };

  // Función para calcular el vuelto automáticamente
  const handleAmountReceivedChange = (amount) => {
    const received = parseFloat(amount) || 0;
    const total = parseFloat(state.selectedSplitBill?.total_amount) || 0;
    const change = Math.max(0, received - total);
    
    setState(prev => ({
      ...prev,
      paymentAmountReceived: amount,
      paymentChange: change
    }));
  };

  // Función para botones de montos rápidos
  const handleQuickAmount = (amount) => {
    const total = parseFloat(state.selectedSplitBill?.total_amount) || 0;
    const finalAmount = amount === 'exact' ? total : amount;
    handleAmountReceivedChange(finalAmount.toString());
  };

  // 📄 Función para generar voucher/recibo de split bill
  const generateSplitBillReceipt = async (splitBill, paymentTypeId, invoiceId) => {
    try {
      const paymentType = paymentTypes.find(pt => pt.id == paymentTypeId);
      const paymentMethodText = paymentType?.title || 'Efectivo';
      
      // Preparar datos para el recibo
      const user = getUserDetailsInLocalStorage();
      const receiptData = {
        // Información básica
        cartItems: splitBill.items || [],
        deliveryType: state.order?.delivery_type || 'dinein',
        customerType: state.order?.customer_type || 'WALKIN',
        customer: state.order?.customer_id ? { id: state.order.customer_id, name: state.order.customer_name || 'Cliente' } : { name: 'Cliente Genérico' },
        tableId: state.order?.table_id,
        tableTitle: state.order?.table_title,
        currency,
        storeSettings,
        printSettings,
        
        // Montos
        itemsTotal: parseFloat(splitBill.total_amount) || 0,
        taxTotal: 0, // Los split bills normalmente no tienen impuestos separados
        serviceChargeTotal: 0, // Los split bills normalmente no tienen cargos por servicio separados
        payableTotal: parseFloat(splitBill.total_amount) || 0,
        
        // Información del pago
        tokenNo: `SPLIT-${splitBill.id}`,
        orderId: splitBill.id,
        paymentMethod: paymentMethodText,
        invoiceId: invoiceId || `SPLIT-${splitBill.id}`,
        isCashPayment: paymentTypeId == 1,
        cashReceived: state.paymentAmountReceived || parseFloat(splitBill.total_amount),
        cashChange: state.paymentChange || 0,
        
        // Información del personal
        cashierName: user?.name || 'N/A',
        waiterName: state.order?.waiter_name || 'N/A',
        
        // Información específica del split
        splitBillName: splitBill.split_name,
        amountReceived: parseFloat(state.paymentAmountReceived) || parseFloat(splitBill.total_amount),
        changeAmount: state.paymentChange || 0,
        discount: 0 // Los split bills normalmente no tienen descuentos
      };
      
      setDetailsForReceiptPrint(receiptData);
      
      // Obtener la estación de impresión de tipo 'receipt' marcada como default
      const receiptStation = state.stations?.find(s => s.station_type === 'receipt' && s.is_default) || 
                           state.stations?.find(s => s.station_type === 'receipt');
      
      if (receiptStation?.connection_type === 'usb' && receiptStation?.usb_printer_name) {
        // Si hay una impresora USB configurada, imprimir directamente a ella
        try {
          // Generar el contenido HTML del recibo directamente
          const receiptContent = generateSplitBillReceiptHTML(splitBill, paymentTypeId, invoiceId);
          
          // Llamar a la API para imprimir en la impresora USB
          toast.loading(`Imprimiendo en ${receiptStation.usb_printer_name}...`);
          
          try {
            // Llamar a la API de impresión USB
            const printResult = await printToUSB(
              receiptStation.usb_printer_name, 
              receiptContent,
              { 
                                    paperWidth: receiptStation.paper_width || 80,
                fontSize: receiptStation.font_size || 'medium'
              }
            );
            
            toast.dismiss();
            if (printResult.success) {
              toast.success(`Impresión enviada a ${receiptStation.usb_printer_name}`);
            } else {
              throw new Error(printResult.error || 'Error de impresión');
            }
          } catch (printError) {
            toast.dismiss();
            toast.error(`Error al imprimir: ${printError.message}`);
            console.error("❌ Error de impresión USB:", printError);
            // NO MÁS FALLBACK AL NAVEGADOR - SOLO BACKEND
          }
        } catch (error) {
          console.error("❌ Error al generar contenido del recibo:", error);
          toast.error("Error al generar recibo");
          // NO MÁS FALLBACK AL NAVEGADOR - SOLO BACKEND
        }
      } else {
        // FORZAR BACKEND SIEMPRE - NUNCA MÁS NAVEGADOR DESDE MÓVIL
        console.log("🖨️ FORZANDO impresión por backend (sin modal del navegador)");
        
        try {
          // Generar el contenido HTML del recibo directamente
          const receiptContent = generateSplitBillReceiptHTML(splitBill, paymentTypeId, invoiceId);
          
          // Usar impresora por defecto o la configurada
          const printerName = receiptStation?.usb_printer_name || 'POS-80';
          
          console.log("🖨️ Imprimiendo en impresora:", printerName);
          toast.loading(`Imprimiendo en ${printerName}...`);
          
          // FORZAR BACKEND - NUNCA NAVEGADOR
          const printResult = await printToUSB(
            printerName, 
            receiptContent,
            { 
              paperWidth: receiptStation?.paper_width || 80,
              fontSize: receiptStation?.font_size || 'medium'
            }
          );
          
          toast.dismiss();
          if (printResult.success) {
            toast.success(`Impresión enviada a ${printerName}`);
          } else {
            toast.error(printResult.error || 'Error de impresión');
          }
        } catch (printError) {
          toast.dismiss();
          console.error("❌ Error de impresión forzada:", printError);
          toast.error('Error al imprimir: ' + printError.message);
        }
      }
      
      console.log('📄 Voucher de split bill generado exitosamente');
      
    } catch (error) {
      console.error('❌ Error generando voucher:', error);
      toast.error('No se pudo generar el voucher, pero el pago se procesó correctamente');
    }
  };

  return (
    <Page>
      <div className="flex items-center gap-6">
        <h3 className="text-3xl font-light">{t('orders.title')}</h3>
        <button
          onClick={refreshOrders}
          className = "flex items-center gap-1 rounded-xl text-restro-text shadow-none transition active:scale-95 px-2 py-1 bg-restro-gray hover:bg-restro-button-hover border border-restro-border-green"
        >
          <IconRefresh size={22} stroke={iconStroke} /> {t('orders.refresh')}
        </button>

      </div>

      {kitchenOrders?.length == 0 && (
        <div className="w-full h-[calc(100vh-15vh)] flex gap-4 flex-col items-center justify-center">
          <img
            src="/assets/illustrations/orders-not-found.webp"
            alt={t('orders.no_orders_img_alt')}
            className="w-1/2 md:w-60"
          />
          <p className="text-gray-400">{t('orders.no_orders')}</p>
        </div>
      )}

      {kitchenOrders?.length > 0 && (
        <div className={`mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4 `}>
          {kitchenOrders.map((order, index) => {
            const { table_id, table_title, floor, orders, order_ids } = order;

            const tokenNoArray = orders.map(o=>o.token_no);
            const tokens = tokenNoArray.join(",")

            const isPaid = orders.every((o)=>o.payment_status=='paid');
            // LÓGICA CORRECTA: Mostrar botones cuando todos los ITEMS estén completados (no la orden)
            const allItemsCompleted = orders.every(order => 
              order.items.every(item => 
                item.status === 'completed' || item.status === 'delivered' || item.status === 'cancelled'
              )
            );

            return (
              <div
                key={index}
                className = "flex flex-col divide-y divide-dashed divide-gray-200 dark:divide-gray-700 px-4 py-5 border rounded-2xl border-restro-border-green"
              >
                <div className="flex md:items-center flex-col md:flex-row md:justify-between md:text-center gap-2 pb-2">
                  <div className="flex items-center gap-2">
                    <div className = "flex w-12 h-12 rounded-full items-center justify-center bg-restro-gray">
                      {table_id ? (
                        <IconArmchair size={24} stroke={iconStroke} />
                      ) : (
                        <IconReceipt size={24} stroke={iconStroke} />
                      )}
                    </div>
                    <div>
                      <p className="font-bold">
                        {table_id ? `${table_title}` : t('orders.dine_out_or_delivery')}
                      </p>
                      {floor && <p className="text-sm">{floor}</p>}
                    </div>
                  </div>
                  {/* 💎 BOTONES PROFESIONALES - ORDEN LISTA PARA COBRAR */}
                  {allItemsCompleted && (
                    <div className="grid grid-cols-2 gap-3 mt-4 p-3 bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20 rounded-xl border border-emerald-200 dark:border-emerald-700">
                      
                      {/* 💰 BOTÓN PRINCIPAL: PAGAR ORDEN COMPLETA - SOLO CAJEROS */}
                      {!isPaid && canProcessPayments && (
                        <button
                          onClick={() => btnShowPayAndComplete(order_ids, order)}
                          className="col-span-2 px-4 py-4 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl hover:from-emerald-700 hover:to-emerald-800 transition-all duration-300 flex items-center justify-center gap-3 font-bold text-base shadow-xl hover:shadow-2xl transform hover:scale-[1.03] active:scale-[0.97] border-2 border-emerald-500"
                        >
                          <div className="bg-white/20 p-2 rounded-full">
                            <IconCash size={20} stroke={2.5} />
                          </div>
                          <div className="text-left">
                            <div className="text-sm opacity-90">💵 COBRAR ORDEN</div>
                            <div className="text-lg font-black">
                              {currency}{
                                orders.reduce((total, order) => 
                                  total + order.items.reduce((itemTotal, item) => 
                                    itemTotal + (parseFloat(item.price) * parseInt(item.quantity))
                                  , 0)
                                , 0).toFixed(2)
                              }
                            </div>
                          </div>
                        </button>
                      )}

                      {/* 🚫 MENSAJE PARA USUARIOS SIN PERMISOS DE PAGO */}
                      {!isPaid && !canProcessPayments && (
                        <div className="col-span-2 px-4 py-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-700 rounded-xl">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-yellow-100 dark:bg-yellow-800 rounded-full flex items-center justify-center">
                              <IconCash size={18} stroke={2} className="text-yellow-600 dark:text-yellow-300" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-yellow-800 dark:text-yellow-200">
                                🔐 Orden Lista para Cobrar
                              </h4>
                              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                                Solo los cajeros pueden procesar pagos. Contacta a un cajero para cobrar esta orden.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* 🧾 IMPRIMIR RECIBO */}
                      <button
                        onClick={() => btnPrintReceipt(order_ids, tokens)}
                        className="px-4 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-lg hover:from-slate-700 hover:to-slate-800 transition-all duration-200 flex items-center justify-center gap-2 font-semibold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.05] active:scale-[0.95]"
                      >
                        <IconReceipt size={16} stroke={2.5} />
                        🧾 Recibo
                      </button>

                      {/* ❌ CANCELAR - SOLO CAJEROS Y ADMINS */}
                      {canCancelOrders && (
                        <button
                          onClick={() => btnShowCancelOrderModal(order_ids)}
                          className="px-4 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 transition-all duration-200 flex items-center justify-center gap-2 font-semibold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.05] active:scale-[0.95]"
                        >
                          <IconX size={16} stroke={2.5} />
                          ❌ Cancelar
                        </button>
                      )}

                      {/* 🧾 CUENTA SEPARADA - SOLO CAJEROS */}
                      {canProcessPayments && (
                        <button
                          onClick={() => btnShowSplitBillModal(order_ids, order)}
                          className="col-span-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all duration-200 flex items-center justify-center gap-2 font-semibold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
                        >
                          <IconSeparator size={16} stroke={2.5} />
                          🧾 Dividir Cuenta
                        </button>
                      )}

                      {/* ✅ MARCAR ORDEN COMO ENTREGADA (solo si está pagado y completado) */}
                      {isPaid && (
                        <button
                          onClick={() => btnShowCompleteOrderModal(order_ids)}
                          className="col-span-2 px-4 py-3 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transition-all duration-200 flex items-center justify-center gap-2 font-semibold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
                          title="Marcar que la orden fue entregada al cliente y cerrar el proceso"
                        >
                          <IconCheck size={16} stroke={2.5} />
                          ✅ ORDEN ENTREGADA
                        </button>
                      )}

                      {/* 🌟 FEEDBACK (si está habilitado) */}
                      {storeSettings?.is_feedback_enabled && (
                        <button
                          onClick={() => btnCollectFeedback(order_ids)}
                          className="col-span-2 px-4 py-3 bg-gradient-to-r from-yellow-600 to-yellow-700 text-white rounded-lg hover:from-yellow-700 hover:to-yellow-800 transition-all duration-200 flex items-center justify-center gap-2 font-semibold text-sm shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
                        >
                          <IconStars size={16} stroke={2.5} />
                          🌟 Calificar Servicio
                        </button>
                      )}
                    </div>
                  )}
                  
                  {/* Menú desplegable mientras los items están en preparación */}
                  {!allItemsCompleted && (
                  <div className="dropdown dropdown-end">
                    <div
                      tabIndex={0}
                      role="button"
                      className="m-1 btn btn-sm btn-circle bg-transparent border-none shadow-none p-2 rounded-full hover:bg-restro-button-hover"
                    >
                      <IconDotsVertical size={18} stroke={iconStroke} />
                    </div>
                    <ul
                      tabIndex={0}
                      className="dropdown-content z-[1] menu p-2 shadow bg-base-100 rounded-lg w-52 border border-restro-border-green "
                    >
                      <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none "
                          onClick={() => {
                            btnPrintReceipt(order_ids, tokens);
                          }}
                        >
                          <IconReceipt size={18} stroke={iconStroke} /> {t('orders.print_receipt')}
                        </button>
                      </li>
                      {storeSettings?.is_feedback_enabled ? <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none "
                          onClick={() => {
                            btnCollectFeedback(order_ids);
                          }}
                        >
                          <IconStars size={18} stroke={iconStroke} /> {t('orders.collect_feedback')}
                        </button>
                      </li>:<></>}
                      <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none text-restro-red"
                          onClick={() => {
                            btnShowCancelOrderModal(order_ids);
                          }}
                        >
                          <IconX size={18} stroke={iconStroke} /> {t('orders.cancel')}
                        </button>
                      </li>
                      <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none text-restro-green"
                          onClick={() => {
                            if(isPaid == false) {
                              toast.error(t('orders.payment_not_collected_error'));
                              return;
                            }
                            btnShowCompleteOrderModal(order_ids);
                          }}
                        >
                          <IconCheck size={18} stroke={iconStroke} /> {t('orders.complete')}
                        </button>
                      </li>
                      <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none "
                          onClick={() => {
                            if(isPaid == true) {
                              toast.error(t('orders.payment_already_collected_error'));
                              return;
                            }
                            btnShowPayAndComplete(order_ids, order);
                          }}
                        >
                          <IconCash size={18} stroke={iconStroke} /> {t('orders.pay_complete')}
                        </button>
                      </li>
                        {/* 🔐 DIVIDIR CUENTA - SOLO CAJEROS */}
                        {canProcessPayments && (
                      <li>
                        <button
                          className="flex items-center gap-2 bg-transparent border-none shadow-none text-blue-600"
                          onClick={() => {
                            btnShowSplitBillModal(order_ids, order);
                          }}
                        >
                          <IconSeparator size={18} stroke={iconStroke} /> {t('orders.split_bill')}
                        </button>
                      </li>
                        )}
                    </ul>
                  </div>
                  )}
                </div>

                                {/* 💳 PANEL DE CUENTAS SEPARADAS - MEJORADO */}
                <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-blue-600 rounded-lg">
                        <IconSeparator size={18} stroke={2} className="text-white" />
                      </div>
                      <div>
                        <h5 className="font-bold text-blue-800 dark:text-blue-200 text-lg">
                          {order.splitBills?.length > 0 ? t('orders.manage_split_bills') : 'Gestionar Pago'}
                        </h5>
                        <p className="text-sm text-blue-600 dark:text-blue-300">
                          {order.splitBills?.length > 0 
                            ? `${order.splitBills.length} cuenta(s) separada(s)` 
                            : 'Sin cuentas separadas'
                          }
                        </p>
                      </div>
                    </div>
                    {/* 🔐 CREAR CUENTA SEPARADA - SOLO CAJEROS */}
                    {canProcessPayments && (
                    <button
                      onClick={() => btnShowSplitBillModal(order_ids, order)}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition flex items-center gap-2 shadow-lg"
                    >
                      <IconPlus size={16} stroke={2} />
                      {t('orders.create_split_bill')}
                    </button>
                    )}
                  </div>

                  {/* Lista de cuentas separadas */}
                  {order.splitBills && order.splitBills.length > 0 ? (
                    <div className="grid gap-3">
                      {order.splitBills.map((split, idx) => (
                        <div key={split.id} className="bg-white dark:bg-gray-800 rounded-lg border shadow-md hover:shadow-lg transition-shadow">
                          <div className="p-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-lg font-bold text-gray-700 dark:text-gray-300">
                                      #{idx + 1}
                                    </span>
                                    <h6 className="font-semibold text-gray-900 dark:text-white">
                                      {split.split_name || `Cuenta ${idx + 1}`}
                                    </h6>
                                  </div>
                                  <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                                    split.status === 'paid' 
                                      ? 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100' 
                                      : 'bg-orange-100 text-orange-800 dark:bg-orange-800 dark:text-orange-100'
                                  }`}>
                                    {split.status === 'paid' ? '✅ Pagada' : '⏳ Pendiente'}
                                  </span>
                                </div>
                                
                                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400 mb-3">
                                  <span className="flex items-center gap-1">
                                    <IconBoxSeam size={14} stroke={2} />
                                    {split.total_items} artículo(s)
                                  </span>
                                  <span className="flex items-center gap-1 font-semibold text-lg text-gray-900 dark:text-white">
                                    <IconCash size={16} stroke={2} />
                                    {currency}{parseFloat(split.total_amount).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Botones de acción */}
                            <div className="flex gap-2 pt-3 border-t border-gray-200 dark:border-gray-600">
                              {split.status === 'pending' ? (
                                <>
                                  {/* 🔐 BOTONES DE PAGO - SOLO CAJEROS */}
                                  {canProcessPayments && (
                                <>
                                  <button
                                    onClick={() => btnShowPaySplitBillModal(split)}
                                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2 font-medium"
                                  >
                                    <IconCash size={16} stroke={2} />
                                    💳 Pagar Ahora
                                  </button>
                                  <button
                                    onClick={() => btnDeleteSplitBill(split.id)}
                                    className="px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                                    title={t('orders.confirm_delete_split_bill')}
                                  >
                                    <IconTrash size={16} stroke={2} />
                                  </button>
                                    </>
                                  )}
                                </>
                              ) : (
                                <div className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-100 text-green-800 dark:bg-green-800 dark:text-green-100 rounded-lg font-medium">
                                  <IconCheck size={16} stroke={2} />
                                  ✅ Cuenta Pagada
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <div className="mb-4">
                        <IconSeparator size={48} stroke={1} className="mx-auto text-blue-300" />
                      </div>
                      <p className="text-blue-600 dark:text-blue-400 font-medium mb-4">
                        No hay cuentas separadas aún
                      </p>
                      
                      {/* Botones de pago rápido */}
                      <div className="space-y-3">
                        {(() => {
                          const totalOrder = order.orders.reduce((sum, o) => sum + parseFloat(o.total || 0), 0);
                          const paidSplitBills = order.splitBills?.filter(split => split.status === 'paid') || [];
                          const totalPaid = paidSplitBills.reduce((sum, split) => sum + parseFloat(split.total_amount || 0), 0);
                          const remainingAmount = totalOrder - totalPaid;
                          
                          return remainingAmount > 0 ? (
                        <button
                              onClick={() => btnShowPaySplitBillModal({ 
                                id: 'new', 
                                split_name: 'Pago Completo', 
                                total_amount: remainingAmount 
                              })}
                          className="w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition flex items-center justify-center gap-2 font-semibold text-lg"
                        >
                          <IconCash size={20} stroke={2} />
                          💳 Pagar Orden Completa
                          <span className="ml-2 bg-green-700 px-2 py-1 rounded text-sm">
                                {currency}{remainingAmount.toFixed(2)}
                          </span>
                        </button>
                          ) : (
                            <div className="w-full px-4 py-3 bg-gray-400 text-white rounded-lg flex items-center justify-center gap-2 font-semibold text-lg">
                              <IconCheck size={20} stroke={2} />
                              ✅ Orden Completamente Pagada
                            </div>
                          );
                        })()}
                        
                        <div className="text-center text-sm text-gray-500">
                          o crea cuentas separadas arriba ↑
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {orders.map((o, i) => {
                  const {
                    id,
                    date,
                    delivery_type,
                    customer_type,
                    customer_id,
                    customer_name,
                    status,
                    payment_status,
                    token_no,
                    items,
                  } = o;

                  return (
                    <div className = "py-2 px-2 mt-2 mb-2 rounded-xl bg-gray-50 dark:bg-restro-gray" key={i}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center justify-center flex-col text-center">
                          <p>{t('orders.token')}</p>
                          <div className = "w-12 h-12 flex items-center justify-center font-bold rounded-full bg-gray-700 dark:bg-[#0a0a0a] text-white" >
                            {token_no}
                          </div>
                        </div>
                        <div className="text-end">
                          <p>
                            {new Intl.DateTimeFormat("en-US", {
                              timeStyle: "short",
                            }).format(new Date(date))}
                          </p>
                          <p className={clsx("flex gap-2 items-center text-sm", {
                            "text-amber-500": payment_status == "pending",
                            "text-restro-green": payment_status == "paid",
                          })}>
                            {" "}
                            <IconCash stroke={iconStroke} size={18} />{" "}
                            {payment_status.toUpperCase()}
                          </p>
                        </div>
                      </div>

                      {/* order items */}
                      <div className="mt-4 flex flex-col divide-y divide-gray-200 dark:divide-gray-700">
                        {items.map((item, index) => {
                          const {
                            id: orderItemId,
                            order_id,
                            item_id,
                            item_title,
                            variant_id,
                            variant_title,
                            quantity,
                            status,
                            date,
                            addons,
                            notes,
                          } = item;

                          const addonsText =
                            addons?.length > 0
                              ? addons?.map((a) => a.title)?.join(", ")
                              : null;

                          return (
                            <div
                              key={index}
                              className="flex items-center gap-2 py-2"
                            >
                              {/* status */}
                              {status == "preparing" && (
                                <IconClock
                                  stroke={iconStroke}
                                  className="text-restro-yellow"
                                />
                              )}
                              {status == "completed" && (
                                <IconCheck
                                  stroke={iconStroke}
                                  className="text-restro-green"
                                />
                              )}
                              {status == "cancelled" && (
                                <IconX
                                  stroke={iconStroke}
                                  className="text-restro-red"
                                />
                              )}
                              {status == "delivered" && (
                                <IconChecks
                                  stroke={iconStroke}
                                  className="text-restro-green"
                                />
                              )}
                              {/* status */}

                              {/* item title */}
                              <div className="flex-1">
                                <p>
                                  {item_title} {variant_title} x {quantity}
                                </p>
                                {addonsText && (
                                  <p className="text-sm text-gray-700 dark:text-white">
                                    Addons: {addonsText}
                                  </p>
                                )}
                                {notes && (
                                  <p className="text-sm text-gray-700 dark:text-white">
                                    Notes: {notes}
                                  </p>
                                )}
                              </div>
                              {/* item title */}

                              {/* action */}
                              <div className="dropdown dropdown-left">
                                <div
                                  tabIndex={0}
                                  role="button"
                                  className="btn btn-sm btn-circle bg-transparent border-none shadow-none m-1"
                                >
                                  <IconDotsVertical
                                    size={18}
                                    stroke={iconStroke}
                                  />
                                </div>
                                <ul
                                  tabIndex={0}
                                  className="dropdown-content z-[1] menu p-2 shadow bg-base-100 w-52 rounded-lg border border-restro-border-green"
                                >
                                  <li>
                                    <button
                                      className="flex items-center gap-2 bg-transparent border-none shadow-none text-restro-yellow"
                                      onClick={() => {
                                        btnChangeOrderItemStatus(
                                          orderItemId,
                                          "preparing"
                                        );
                                      }}
                                    >
                                      <IconClock
                                        size={18}
                                        stroke={iconStroke}
                                      />{" "}
                                      {t('orders.preparing')}
                                    </button>
                                  </li>
                                  <li>
                                    <button
                                      className="flex items-center gap-2 bg-transparent border-none shadow-none text-restro-green"
                                      onClick={() => {
                                        btnChangeOrderItemStatus(
                                          orderItemId,
                                          "completed"
                                        );
                                      }}
                                    >
                                      <IconCheck
                                        size={18}
                                        stroke={iconStroke}
                                      />{" "}
                                      {t('orders.completed')}
                                    </button>
                                  </li>
                                  <li>
                                    <button
                                      className="flex items-center gap-2 bg-transparent border-none shadow-none "
                                      onClick={() => {
                                        btnChangeOrderItemStatus(
                                          orderItemId,
                                          "delivered"
                                        );
                                      }}
                                    >
                                      <IconChecks
                                        size={18}
                                        stroke={iconStroke}
                                      />{" "}
                                      {t('orders.delivered')}
                                    </button>
                                  </li>
                                  <li>
                                    <button
                                      className="flex items-center gap-2 bg-transparent border-none shadow-none text-restro-red"
                                      onClick={() => {
                                        btnChangeOrderItemStatus(
                                          orderItemId,
                                          "cancelled"
                                        );
                                      }}
                                    >
                                      <IconX size={18} stroke={iconStroke} />{" "}
                                      {t('orders.cancelled')}
                                    </button>
                                  </li>
                                </ul>
                              </div>
                              {/* action */}
                            </div>
                          );
                        })}
                      </div>
                      {/* order items */}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* dialog: successful order item status update */}
      <dialog id="modal-order-item-status-update" className="modal">
        <div className = "modal-box border border-restro-border-green rounded-2xl">
          <h3 className="font-bold text-lg">{t('orders.success')}</h3>
          <p className="py-4">{t('orders.order_item_status_success')}</p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn transition active:scale-95 hover:shadow-lg px-4 py-3 border border-restro-border-green rounded-xl dark:hover:border-restro-gray">{t('orders.close')}</button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: successful order item status update */}

      {/* dialog: cancel order */}
      <dialog id="modal-order-cancel" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <h3 className="font-bold text-lg">{t('orders.alert')}</h3>
          <p className="py-4">
            {t('orders.cancel_order_alert')}
          </p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn transition active:scale-95 hover:shadow-lg px-4 py-3 border border-restro-border-green rounded-xl bg-restro-gray hover:bg-restro-button-hover">{t('orders.dismiss')}</button>
              <button
                onClick={() => {
                  btnCancelOrder();
                }}
                className={`ml-2 btn bg-restro-red text-white hover:bg-red-500 transition active:scale-95 px-4 py-3 rounded-xl border-restro-red hover:border-red-600`}
              >
                {t('orders.confirm')}
              </button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: cancel order */}

      {/* dialog: complete order */}
      <dialog id="modal-order-complete" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <h3 className="font-bold text-lg">{t('orders.alert')}</h3>
          <p className="py-4">
            {t('orders.complete_order_alert')}
          </p>
          <div className="modal-action">
            <form method="dialog">
              {/* if there is a button in form, it will close the modal */}
              <button className="btn border-restro-gray bg-restro-gray rounded-xl hover:bg-restro-button-hover">{t('orders.dismiss')}</button>
              <button
                onClick={() => {
                  btnCompleteOrder();
                }}
                className="ml-2 btn bg-restro-green border-restro-green-light hover:bg-restro-green-button-hover rounded-xl"
              >
                {t('orders.confirm')}
              </button>
            </form>
          </div>
        </div>
      </dialog>
      {/* dialog: complete order */}

      {/* dialog: complete order & payment summary */}
      <dialog id="modal-order-summary-complete" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg">{t('orders.pay_complete_order')}</h3>
            <form method='dialog'>
              <button className="btn btn-sm btn-circle text-restro-red border-none transition active:scale-95 hover:bg-restro-gray"><IconX size={18} stroke={iconStroke} /></button>
            </form>
          </div>

          <div className="my-6">
            {/* 🍽️ DETALLE DE LA COMIDA */}
            <div className="mb-6 p-4 bg-gradient-to-r from-slate-50 to-gray-50 dark:from-slate-800/50 dark:to-gray-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
              <h4 className="font-bold text-lg mb-4 flex items-center gap-2 text-slate-700 dark:text-slate-200">
                🍽️ Detalle de la Orden
              </h4>
              
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {state.summaryOrders?.map((order, orderIndex) => 
                  order.items?.map((item, itemIndex) => (
                    <div key={`${orderIndex}-${itemIndex}`} className="flex items-center justify-between py-2 px-3 bg-white dark:bg-slate-700 rounded-lg shadow-sm border border-slate-100 dark:border-slate-600">
                      <div className="flex-1">
                        <div className="font-semibold text-slate-800 dark:text-white">
                          {item.item_title}
                        </div>
                        {item.variant_title && (
                          <div className="text-sm text-slate-600 dark:text-slate-300">
                            📝 {item.variant_title}
                          </div>
                        )}
                        {item.addons && item.addons.length > 0 && (
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            ➕ {item.addons.map(addon => addon.title).join(', ')}
                          </div>
                        )}
                        {item.notes && (
                          <div className="text-xs text-blue-600 dark:text-blue-400 italic">
                            💬 {item.notes}
                          </div>
                        )}
                      </div>
                      
                      <div className="text-right ml-4">
                        <div className="text-sm text-slate-600 dark:text-slate-300">
                          {item.quantity}x
                        </div>
                        <div className="font-bold text-emerald-600 dark:text-emerald-400">
                          {currency}{(parseFloat(item.price) * parseInt(item.quantity)).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 💰 RESUMEN DE COSTOS */}
            <div className="my-8 space-y-4 px-1">
            {[
              { label: t('orders.items_net_total'), value: state.summaryNetTotal },
              { label: t('orders.tax_total'), value: state.summaryTaxTotal, prefix: "+" },
              { label: t('orders.service_charge_total'), value: state.summaryServiceChargeTotal, prefix: "+" },
            ].map(({ label, value, prefix = "" }, index) => (
              <div key={index} className="flex items-center justify-between text-restro-text">
                <p>{label}</p>
                <p className="text-lg">
                  {prefix}{currency}{value.toFixed(2)}
                </p>
              </div>
            ))}

            <div className="flex items-center justify-between border-t-2 border-emerald-300 dark:border-emerald-600 pt-4 mt-4 bg-gradient-to-r from-emerald-50 to-green-50 dark:from-emerald-900/20 dark:to-green-900/20 p-4 rounded-xl">
              <p className="text-2xl font-bold text-emerald-800 dark:text-emerald-200">💰 {t('orders.payable_total')}</p>
              <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                {currency}{state.summaryTotal.toFixed(2)}
              </p>
            </div>
          </div>

            <label
              htmlFor="print_receipt"
              className="mt-4 w-full flex justify-end items-center gap-2 "
            >
              <input
                type="checkbox"
                className="checkbox rounded-lg"
                id="print_receipt"
                ref={printReceiptRef}
              />{" "}
              {t('orders.print_receipt_option')}
            </label>
          </div>

          {/* 💳 MÉTODOS DE PAGO */}
          <div className="mb-6">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2">
              💳 Método de Pago
            </h4>
          <div className="grid grid-cols-3 gap-2">
            {paymentTypes.map((paymentType, i)=>{
              const uniqueId = `icon-${paymentType?.id}`;
                const isCash = paymentType?.title?.toLowerCase().includes('efectivo') || paymentType?.title?.toLowerCase().includes('cash');
                
              return <label key={i} className=''>
                <input
                checked={state?.selectedPaymentType == paymentType?.id}
                onChange={e=>{
                  setState({
                    ...state,
                    selectedPaymentType: e.target.value,
                      isCashPayment: isCash,
                      cashReceived: '',
                      cashChange: 0,
                  });
                }} type="radio" name="payment_type" id={uniqueId} value={paymentType?.id} className='peer hidden' />
                  <label htmlFor={uniqueId} className='border dark:border-restro-gray rounded-2xl flex items-center justify-center gap-1 flex-col px-4 py-3 peer-checked:border-restro-green peer-checked:text-restro-green peer-checked:font-bold cursor-pointer transition hover:bg-green-50 dark:hover:bg-green-900/20'>
                  {paymentType?.icon ? <div>{PAYMENT_ICONS[paymentType?.icon]}</div>:<></>}
                  <p className='text-xs'>{paymentType.title}</p>
                    {isCash && <span className="text-xs text-green-600">💵</span>}
                </label>
              </label>
            })}
            </div>
          </div>

          {/* 💵 CAMPOS DE EFECTIVO */}
          {state.isCashPayment && (
            <div className="mb-6 p-4 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 rounded-xl border-2 border-green-200 dark:border-green-700">
              <h4 className="font-bold text-lg mb-4 flex items-center gap-2 text-green-700 dark:text-green-300">
                💵 Pago en Efectivo
              </h4>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-green-700 dark:text-green-300 mb-2">
                    💰 Total a Pagar
                  </label>
                  <div className="p-3 bg-green-100 dark:bg-green-800 rounded-lg border border-green-300 dark:border-green-600">
                    <span className="text-2xl font-black text-green-800 dark:text-green-200">
                      {currency}{state.summaryTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-green-700 dark:text-green-300 mb-2">
                    💵 Efectivo Recibido
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={state.summaryTotal}
                    value={state.cashReceived}
                    onChange={(e) => {
                      const received = parseFloat(e.target.value) || 0;
                      const change = Math.max(0, received - state.summaryTotal);
                      setState({
                        ...state,
                        cashReceived: e.target.value,
                        cashChange: change
                      });
                    }}
                    placeholder={`Ej: ${(state.summaryTotal * 1.2).toFixed(2)}`}
                    className="w-full p-3 border-2 border-green-300 dark:border-green-600 rounded-lg bg-white dark:bg-slate-700 text-lg font-bold text-center focus:border-green-500 focus:ring-2 focus:ring-green-200"
                  />
                </div>

                {state.cashReceived && parseFloat(state.cashReceived) >= state.summaryTotal && (
                  <div className="col-span-2">
                    <label className="block text-sm font-semibold text-blue-700 dark:text-blue-300 mb-2">
                      🔄 Vuelto
                    </label>
                    <div className="p-4 bg-gradient-to-r from-blue-100 to-cyan-100 dark:from-blue-800 dark:to-cyan-800 rounded-lg border-2 border-blue-300 dark:border-blue-600">
                      <span className="text-3xl font-black text-blue-800 dark:text-blue-200">
                        {currency}{state.cashChange.toFixed(2)}
                      </span>
                      {state.cashChange > 0 && (
                        <div className="text-sm text-blue-600 dark:text-blue-300 mt-1">
                          💡 Entregar este vuelto al cliente
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {state.cashReceived && parseFloat(state.cashReceived) < state.summaryTotal && (
                  <div className="col-span-2 p-3 bg-red-100 dark:bg-red-900/30 rounded-lg border border-red-300 dark:border-red-700">
                    <span className="text-red-700 dark:text-red-300 font-semibold">
                      ⚠️ El efectivo recibido es insuficiente. Faltan {currency}{(state.summaryTotal - parseFloat(state.cashReceived)).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="modal-action">
            {/* Botón de pago mejorado */}
              <button
                onClick={() => {
                  btnPayAndComplete();
                }}
              disabled={state.isCashPayment && (!state.cashReceived || parseFloat(state.cashReceived) < state.summaryTotal)}
              className={`w-full rounded-xl transition-all duration-300 px-4 py-4 font-bold text-lg shadow-xl ${
                state.isCashPayment && (!state.cashReceived || parseFloat(state.cashReceived) < state.summaryTotal)
                  ? 'bg-gray-400 cursor-not-allowed opacity-50'
                  : 'bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white hover:shadow-2xl transform hover:scale-[1.02] active:scale-[0.98]'
              }`}
            >
              <div className="flex items-center justify-center gap-3">
                <div className="bg-white/20 p-2 rounded-full">
                  {state.isCashPayment ? <span className="text-xl">💵</span> : <span className="text-xl">💳</span>}
                </div>
                <div>
                  <div className="text-base">
                    {state.isCashPayment ? '💵 PROCESAR PAGO EN EFECTIVO' : '💳 PROCESAR PAGO'}
                  </div>
                  {state.isCashPayment && state.cashChange > 0 && (
                    <div className="text-sm opacity-90">
                      🔄 Vuelto: {currency}{state.cashChange.toFixed(2)}
                    </div>
                  )}
                </div>
              </div>
              </button>
          </div>
        </div>
      </dialog>
      {/* dialog: complete order & payment summary */}

      {/* dialog: complete order */}
      <dialog id="modal-collect-feedback" className="modal">
        <div className="modal-box border border-restro-border-green rounded-2xl ">
          <div className="mx-auto w-16 h-16 flex items-center justify-center rounded-full bg-restro-gray">
            <IconStars stroke={iconStroke} />
          </div>
          <h3 className="mt-4 font-bold text-lg text-center">{t('orders.collect_feedback')}</h3>

          <div className="absolute top-6 right-6">
            <form method="dialog">
              <button className="btn btn-sm btn-circle border-none transition active:scale-95 text-restro-red hover:bg-restro-button-hover">
                <IconX stroke={iconStroke} size={18} />
              </button>
            </form>
          </div>

          <div className="my-4">
            <img src={state.feedbackQRCode} alt={t('orders.feedback_qr_img_alt')} className="w-52 h-52 mx-auto border rounded-lg" />
          </div>

          <p className="text-center italic mb-10" dangerouslySetInnerHTML={{__html: t('orders.feedback_message')}}>

          </p>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex-1 border-b border-restro-gray"></div>
            <div className="w-12 h-12 flex items-center justify-center rounded-full bg-restro-gray">
              OR
            </div>
            <div className="flex-1 border-b border-restro-gray"></div>
          </div>

          <div className="modal-action justify-center">
            <form method="dialog">
              <button
                onClick={() => {
                  btnOpenFeedbackLink();
                }}
                className="btn ml-2 transition active:scale-95 hover:shadow-lg px-4 py-3 border bg-restro-green hover:bg-restro-green-button-hover text-white rounded-xl"
              >
                {t('orders.open_in_new_tab')} <IconExternalLink stroke={iconStroke} />
              </button>
            </form>
          </div>
          </div>
      </dialog>
      {/* dialog: complete order */}

      {/* dialog: split bill */}
      <dialog id="modal-split-bill" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box max-w-4xl border border-restro-border-green dark:rounded-2xl">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-lg">{t('orders.create_split_bill')}</h3>
            <button 
              className="text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" 
              onClick={() => document.getElementById('modal-split-bill').close()}
            >
              <IconX size={18} stroke={iconStroke}/>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Lista de items disponibles */}
            <div>
              <h4 className="font-semibold mb-3">{t('orders.available_items')}</h4>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {!state.splitBillItems ? (
                  <div className="text-center py-4 text-gray-500">
                    {t('orders.loading_items')}...
                  </div>
                ) : state.splitBillItems.length === 0 ? (
                  <div className="text-center py-4 text-gray-500">
                    {t('orders.no_items_available')}
                  </div>
                ) : state.splitBillItems.map((item, index) => {
                  const currentQuantity = state.splitBillCurrentSplit.items.find(
                    si => si.orderItemId === item.order_item_id
                  )?.quantity || 0;
                  
                  return (
                    <div key={item.order_item_id} className="p-3 border border-restro-border-green rounded-lg">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <p className="font-medium">{item.item_title}</p>
                          {item.variant_title && (
                            <p className="text-sm text-gray-500">{item.variant_title}</p>
                          )}
                          <p className="text-sm text-gray-600">
                            {t('orders.available')}: {item.available_quantity} / {item.total_quantity}
                          </p>
                          <p className="text-sm font-medium">{currency}{parseFloat(item.price).toFixed(2)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => btnAddItemToSplit(item, Math.max(0, currentQuantity - 1))}
                            disabled={currentQuantity === 0}
                            className="w-8 h-8 rounded bg-restro-gray hover:bg-restro-button-hover disabled:opacity-50"
                          >
                            <IconMinus size={16} stroke={iconStroke} />
                          </button>
                          <span className="w-8 text-center font-medium">{currentQuantity}</span>
                          <button
                            onClick={() => btnAddItemToSplit(item, currentQuantity + 1)}
                            disabled={currentQuantity >= item.available_quantity}
                            className="w-8 h-8 rounded bg-restro-gray hover:bg-restro-button-hover disabled:opacity-50"
                          >
                            <IconPlus size={16} stroke={iconStroke} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Split bill actual */}
            <div>
              <h4 className="font-semibold mb-3">{t('orders.split_bill_details')}</h4>
              
              <div className="mb-4">
                <label className="block text-sm font-medium mb-1">
                  {t('orders.split_name')}
                </label>
                <input
                  type="text"
                  value={state.splitBillCurrentSplit.splitName}
                  onChange={(e) => setState(prev => ({
                    ...prev,
                    splitBillCurrentSplit: {
                      ...prev.splitBillCurrentSplit,
                      splitName: e.target.value
                    }
                  }))}
                  className="w-full rounded-lg px-3 py-2 border border-restro-border-green bg-white dark:bg-black focus:outline-restro-border-green"
                  placeholder="Opcional - Se generará automáticamente"
                />
              </div>

              <div className="mb-4 max-h-48 overflow-y-auto">
                <h5 className="font-medium mb-2">{t('orders.selected_items')}</h5>
                {state.splitBillCurrentSplit.items.length === 0 ? (
                  <p className="text-gray-500 text-sm">{t('orders.no_items_selected')}</p>
                ) : (
                  <div className="space-y-2">
                    {state.splitBillCurrentSplit.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-2 bg-restro-gray rounded">
                        <div>
                          <p className="text-sm font-medium">{item.itemTitle}</p>
                          <p className="text-xs text-gray-500">
                            {item.quantity} x {currency}{parseFloat(item.unitPrice).toFixed(2)}
                          </p>
                        </div>
                        <p className="font-medium">{currency}{parseFloat(item.totalPrice).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 p-3 bg-restro-gray rounded-lg">
                <div className="flex justify-between text-sm">
                  <span>{t('orders.net_total')}:</span>
                  <span>{currency}{state.splitBillCurrentSplit.netAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{t('orders.tax_total')}:</span>
                  <span>{currency}{state.splitBillCurrentSplit.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>{t('orders.service_charge')}:</span>
                  <span>{currency}{state.splitBillCurrentSplit.serviceChargeAmount.toFixed(2)}</span>
                </div>
                <hr className="border-restro-border-green" />
                <div className="flex justify-between font-bold">
                  <span>{t('orders.total')}:</span>
                  <span>{currency}{state.splitBillCurrentSplit.totalAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="modal-action">
            <button
              onClick={btnCreateSplitBill}
              disabled={state.splitBillCurrentSplit.items.length === 0}
              className="w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('orders.create_split_bill')}
            </button>
          </div>
        </div>
      </dialog>
      {/* dialog: split bill */}

      {/* dialog: pay split bill - MODAL MEJORADO */}
      <dialog id="modal-pay-split-bill" className="modal modal-bottom sm:modal-middle">
        <div className="modal-box border border-restro-border-green dark:rounded-2xl w-11/12 max-w-3xl">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-xl">{t('orders.pay_split_bill')}</h3>
            <button 
              className="text-restro-red p-2 rounded-full bg-restro-gray hover:bg-restro-button-hover" 
              onClick={() => document.getElementById('modal-pay-split-bill').close()}
            >
              <IconX size={18} stroke={iconStroke}/>
            </button>
          </div>

          {/* Información de la cuenta */}
          {state.selectedSplitBill && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-4 mb-6 border border-blue-200 dark:border-blue-700">
              <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">
                {state.selectedSplitBill.split_name}
              </h4>
              <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                {t('orders.amount_to_pay')}: {currency}{parseFloat(state.selectedSplitBill.total_amount).toFixed(2)}
              </div>
            </div>
          )}

          {/* Selección de método de pago */}
          <div className="mb-6">
            <h5 className="font-semibold mb-3">{t('orders.select_payment_method_for_split')}</h5>
            <div className="grid grid-cols-3 gap-3">
              {paymentTypes.map((paymentType, i) => {
                const uniqueId = `split-payment-${paymentType?.id}`;
                return (
                  <label key={i} className=''>
                    <input
                      checked={state?.selectedPaymentType == paymentType?.id}
                      onChange={e => {
                        setState({
                          ...state,
                          selectedPaymentType: e.target.value,
                        });
                      }} 
                      type="radio" 
                      name="split_payment_type" 
                      id={uniqueId} 
                      value={paymentType?.id} 
                      className='peer hidden' 
                    />
                    <label 
                      htmlFor={uniqueId} 
                      className='border dark:border-restro-gray rounded-2xl flex items-center justify-center gap-1 flex-col px-4 py-3 peer-checked:border-restro-green peer-checked:text-restro-green peer-checked:font-bold cursor-pointer transition hover:bg-gray-50 dark:hover:bg-gray-800'
                    >
                      {paymentType?.icon ? <div>{PAYMENT_ICONS[paymentType?.icon]}</div> : <></>}
                      <p className='text-xs'>{paymentType.title}</p>
                    </label>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Campo de monto recibido (solo para efectivo) */}
          {state.selectedPaymentType && (paymentTypes.find(pt => pt.id == state.selectedPaymentType)?.title?.toLowerCase().includes('efectivo') || paymentTypes.find(pt => pt.id == state.selectedPaymentType)?.title?.toLowerCase().includes('cash')) ? (
            <div className="mb-6">
              <h5 className="font-semibold mb-3">{t('orders.payment_details')}</h5>
              
              {/* Botones de montos rápidos */}
              <div className="mb-4">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Montos rápidos:</p>
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => handleQuickAmount('exact')}
                    className="px-3 py-2 bg-blue-100 text-blue-800 rounded-lg hover:bg-blue-200 transition text-sm"
                  >
                    {t('orders.exact_payment')}
                  </button>
                  <button
                    onClick={() => handleQuickAmount(100)}
                    className="px-3 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition text-sm"
                  >
                    {currency}100
                  </button>
                  <button
                    onClick={() => handleQuickAmount(200)}
                    className="px-3 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition text-sm"
                  >
                    {currency}200
                  </button>
                  <button
                    onClick={() => handleQuickAmount(500)}
                    className="px-3 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition text-sm"
                  >
                    {currency}500
                  </button>
                  <button
                    onClick={() => handleQuickAmount(1000)}
                    className="px-3 py-2 bg-gray-100 text-gray-800 rounded-lg hover:bg-gray-200 transition text-sm"
                  >
                    {currency}1000
                  </button>
                </div>
              </div>

              {/* Input de monto recibido */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">{t('orders.amount_received')}</label>
                  <input
                    type="number"
                    step="0.01"
                    value={state.paymentAmountReceived}
                    onChange={(e) => handleAmountReceivedChange(e.target.value)}
                    placeholder={t('orders.enter_received_amount')}
                    className="w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-restro-green dark:bg-gray-800 dark:border-gray-600 text-lg"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2">{t('orders.change_amount')}</label>
                  <div className={`w-full px-4 py-3 border rounded-lg text-lg font-bold ${
                    state.paymentChange > 0 ? 'bg-green-50 text-green-800 border-green-200' : 'bg-gray-50 text-gray-600 border-gray-200'
                  } dark:bg-gray-800 dark:border-gray-600`}>
                    {currency}{state.paymentChange.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Advertencia si el monto es insuficiente */}
              {state.paymentAmountReceived && parseFloat(state.paymentAmountReceived) < parseFloat(state.selectedSplitBill?.total_amount || 0) && (
                <div className="mt-3 p-3 bg-red-50 text-red-800 rounded-lg border border-red-200">
                  ⚠️ {t('orders.insufficient_amount')}
                </div>
              )}
            </div>
          ) : null}

          <div className="modal-action">
            <button
              onClick={() => btnPaySplitBill(state.selectedSplitBillId, state.selectedPaymentType)}
              disabled={!state.selectedPaymentType}
              className="w-full rounded-xl transition active:scale-95 hover:shadow-lg px-4 py-3 text-white bg-restro-green hover:bg-restro-green-button-hover disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-lg"
            >
              {t('orders.confirm_payment')} 
              {state.selectedSplitBill ? ` - ${currency}${parseFloat(state.selectedSplitBill.total_amount).toFixed(2)}` : ''}
            </button>
          </div>
        </div>
      </dialog>
      {/* dialog: pay split bill - MODAL MEJORADO */}

    </Page>
  );
}
