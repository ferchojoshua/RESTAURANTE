import React from "react";
import { getDetailsForReceiptPrint } from "../helpers/ReceiptHelper";
import { getImageURL } from "../helpers/ImageHelper";
import { useTranslation } from "react-i18next";
import {
  IconBrandInstagram,
  IconBrandWhatsapp,
  IconClock,
  IconMail,
  IconMapPin,
  IconPhone,
  IconWorldWww,
  IconPrinter,
} from "@tabler/icons-react";

export default function PrintReceiptPage() {
  const { t } = useTranslation();
  const receiptDetails = getDetailsForReceiptPrint();

  const {
    cartItems,
    deliveryType,
    customerType,
    customer,
    tableId,
    tableTitle,
    currency,
    storeSettings,
    printSettings,
    itemsTotal,
    taxTotal,
    serviceChargeTotal,
    payableTotal,
    tokenNo,
    orderId,
    invoiceId,
    paymentMethod,
    isCashPayment,
    cashReceived,
    cashChange,
    cashierName,
    waiterName,
    discount,
  } = receiptDetails;

  const {
    store_name,
    address,
    phone,
    email,
    store_image: storeImage,
    rtn
  } = storeSettings;

  // Función para verificar si la imagen existe
  const isValidImageUrl = (url) => {
    return url && url.trim() !== '' && url !== 'null' && url !== 'undefined';
  };

  // Función para obtener la URL completa de la imagen
  const getLogoUrl = () => {
    if (!isValidImageUrl(storeImage)) {
      return null;
    }
    
    // Si ya es una URL completa, usarla directamente
    if (storeImage.startsWith('http://') || storeImage.startsWith('https://')) {
      return storeImage;
    }
    
    // Si es una ruta relativa, construir la URL completa
    return getImageURL(storeImage);
  };

  const logoUrl = getLogoUrl();

  const {
    page_format,
    header,
    footer,
    show_notes,
    show_store_details,
    show_customer_details,
    print_token,
  } = printSettings;

  const printThermalReceipt = () => {
    const receiptContent = document.querySelector(".receipt-container").innerHTML;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html>
        <head>
          <title>Comprobante de Venta</title>
          <style>
            body { font-family: 'Arial', sans-serif; font-size: 10px; }
            .receipt-container { width: 58mm; padding: 10px; }
            .store-info img { width: 64px; height: 64px; }
            .store-info h1 { font-size: 20px; }
            .transaction-info .grid { grid-template-columns: 1fr 1fr; gap: 5px; }
            .product-item td { vertical-align: top; padding: 2px 0; }
            .product-name { font-weight: bold; }
            .product-variant { color: #666; margin-left: 10px; }
            .product-addons { color: #666; margin-left: 10px; font-size: 9px; }
            .price { text-align: right; font-family: 'Courier New', Courier, monospace; }
            .total-row { margin-top: 10px; }
            .separator { margin-top: 10px; border-top: 1px dashed #000; padding-top: 5px; }
            .footer p { font-size: 14px; }
            .footer .flex { justify-content: center; }
            .footer .gap-3 { gap: 5px; }
            .no-print { display: none; } /* Hide on print */
          </style>
        </head>
        <body>
          ${receiptContent}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  return (
    <div className="receipt-container">
      {/* La impresión ahora se maneja automáticamente a través del sistema de enrutamiento de impresoras */}

      {/* 1. Encabezado Profesional */}
      {show_store_details == 1 && (
        <header className="store-info">
          {logoUrl && (
            <img
              src={logoUrl}
              className="w-16 h-16 mx-auto mb-2 rounded-full object-cover"
              alt="Logo del Restaurante"
            />
          )}
          <h1 className="text-xl font-black uppercase tracking-wider">
            {store_name}
          </h1>
          <p className="text-xs">{address}</p>
          <p className="text-xs">
            {phone && `Tel: ${phone}`}
            {email && ` | Email: ${email}`}
          </p>
          {rtn && <p className="text-xs font-mono mt-1">RTN: {rtn}</p>}
        </header>
      )}

      {/* 2. Información Clara de la Transacción */}
      <section className="separator">
        <h2 className="text-center font-bold text-base uppercase mb-2">
          Comprobante de Venta
        </h2>
        <div className="transaction-info">
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
            <div className="font-bold">Factura No:</div>
            <div className="text-right font-mono">{invoiceId || orderId || "N/A"}</div>

            <div className="font-bold">Fecha y Hora:</div>
            <div className="text-right">{new Date().toLocaleString()}</div>

            <div className="font-bold">Cajero(a):</div>
            <div className="text-right">{cashierName || "N/A"}</div>

            <div className="font-bold">Atendido por:</div>
            <div className="text-right">{waiterName || "N/A"}</div>

            {tableTitle && (
              <>
                <div className="font-bold">Mesa:</div>
                <div className="text-right">{tableTitle}</div>
              </>
            )}

            <div className="font-bold">Cliente:</div>
            <div className="text-right">
              {(customer?.name && customer.name.toLowerCase() !== 'walkin') 
                ? customer.name 
                : customerType === 'WALKIN' 
                ? 'Cliente Genérico' 
                : customerType || 'Consumidor Final'}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Detalle de Productos con Formato Mejorado */}
      <section className="separator">
        <table>
          <thead>
            <tr>
              <th className="text-left font-bold pb-1">CANT.</th>
              <th className="text-left font-bold pb-1">DESCRIPCIÓN</th>
              <th className="text-right font-bold pb-1">TOTAL</th>
            </tr>
          </thead>
          <tbody>
            {cartItems.map((item, index) => (
              <React.Fragment key={index}>
                <tr className="product-item">
                  <td className="quantity">{item.quantity}x</td>
                  <td>
                    <span className="product-name">{item.title}</span>
                    {item.variant && (
                      <div className="product-variant">
                        - {item.variant.title}
                      </div>
                    )}
                    {item.addons_ids?.length > 0 && (
                      <div className="product-addons">
                        + {item.addons.map((a) => a.title).filter(Boolean).join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="price">{Number(item.quantity * item.price).toFixed(2)}</td>
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </section>

      {/* 4. Resumen de Pago Mejorado */}
      <section className="separator">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="font-semibold">SUBTOTAL:</span>
            <span className="price">{currency}{Number(itemsTotal).toFixed(2)}</span>
          </div>
          {taxTotal > 0 && (
            <div className="flex justify-between">
              <span className="font-semibold">IVA ({storeSettings?.tax_rate || 15}%):</span>
              <span className="price">{currency}{Number(taxTotal).toFixed(2)}</span>
            </div>
          )}
          {serviceChargeTotal > 0 && (
      <div className="flex justify-between">
              <span className="font-semibold">CARGO POR SERVICIO:</span>
              <span className="price">{currency}{Number(serviceChargeTotal).toFixed(2)}</span>
            </div>
          )}
          {discount > 0 && (
            <div className="flex justify-between text-red-500">
              <span className="font-semibold">DESCUENTO:</span>
              <span className="price">-{currency}{Number(discount).toFixed(2)}</span>
            </div>
          )}
          <div className="total-row !mt-2 border-t border-black pt-1">
            <div className="flex justify-between font-black text-base">
              <span>TOTAL A PAGAR:</span>
              <span className="price">{currency}{Number(payableTotal).toFixed(2)}</span>
            </div>
          </div>
      </div>
        {/* Detalle del pago */}
        <div className="mt-2 separator text-xs">
      <div className="flex justify-between">
            <span className="font-semibold">Método de Pago:</span>
            <span className="font-semibold">{paymentMethod}</span>
      </div>
          {isCashPayment && cashReceived && (
            <>
      <div className="flex justify-between">
                <span>Efectivo Recibido:</span>
                <span className="price">{currency}{Number(cashReceived).toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>VUELTO:</span>
                <span className="price">{currency}{Number(cashChange || 0).toFixed(2)}</span>
      </div>
            </>
          )}
      </div>
      </section>

      {/* 5. Mensaje de Agradecimiento y Redes Sociales */}
      <footer className="footer">
        <p className="font-bold text-base mb-2">¡Gracias por su preferencia!</p>
        <p className="italic">Esperamos verlo de nuevo pronto en {store_name}.</p>
        {/* Redes Sociales y Horarios */}
        <div className="mt-3 text-gray-600">
          <p className="font-semibold mb-1">Síguenos en nuestras redes</p>
          <div className="flex justify-center items-center gap-3">
            <IconBrandInstagram size={16} />
            <IconBrandWhatsapp size={16} />
            <IconWorldWww size={16} />
          </div>
          <p className="mt-2">
            <IconClock className="inline-block mr-1" size={12} />
            Horario: Lun - Dom 8:00am - 10:00pm
          </p>
        </div>
        {/* 7. Pie Legal */}
        <div className="mt-4 text-gray-500 text-[10px] italic">
          <p>Este documento es un comprobante de venta. No es una factura fiscal.</p>
          <p>Conserve este voucher para cualquier aclaración.</p>
        </div>
      </footer>
    </div>
  );
}
