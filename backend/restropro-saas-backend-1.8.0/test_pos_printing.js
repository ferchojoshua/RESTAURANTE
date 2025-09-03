#!/usr/bin/env node

/**
 * Script de prueba para impresión POS directa
 * Uso: node test_pos_printing.js [nombre_impresora]
 */

const { printToUSB, detectUSBPrinters } = require('./src/services/usb_printer.service');

async function testPOSPrinting() {
    try {
        console.log("🧪 === PRUEBA DE IMPRESIÓN POS ===");
        console.log("⏰ Timestamp:", new Date().toISOString());
        
        // 1. Detectar impresoras disponibles
        console.log("\n🔍 Paso 1: Detectando impresoras...");
        const printers = await detectUSBPrinters();
        
        if (!printers || printers.length === 0) {
            console.error("❌ No se encontraron impresoras. Verifica que estén instaladas y encendidas.");
            process.exit(1);
        }
        
        console.log(`✅ ${printers.length} impresoras encontradas:`);
        printers.forEach((printer, i) => {
            const typeInfo = printer.connectionType || 'unknown';
            console.log(`   ${i + 1}. "${printer.name}" (${typeInfo}) - ${printer.status}`);
        });
        
        // 2. Seleccionar impresora POS
        const printerName = process.argv[2] || 'POS-80';
        console.log(`\n🖨️ Paso 2: Seleccionando impresora: "${printerName}"`);
        
        const selectedPrinter = printers.find(p => 
            p.name === printerName || 
            p.name.includes(printerName) ||
            printerName.includes(p.name)
        );
        
        if (!selectedPrinter) {
            console.warn(`⚠️ Impresora "${printerName}" no encontrada, usando la primera disponible`);
            const firstPrinter = printers[0];
            console.log(`🔄 Usando: "${firstPrinter.name}"`);
        }
        
        const targetPrinter = selectedPrinter ? selectedPrinter.name : printers[0].name;
        
        // 3. Crear contenido de prueba
        console.log("\n📄 Paso 3: Creando ticket de prueba...");
        const testContent = `
            <div style="text-align: center;">
                <h2>🍕 RESTAURANTE DE PRUEBA</h2>
                <p>Ticket de Prueba POS</p>
                <hr>
            </div>
            
            <div>
                <p><strong>Fecha:</strong> ${new Date().toLocaleDateString()}</p>
                <p><strong>Hora:</strong> ${new Date().toLocaleTimeString()}</p>
                <p><strong>Mesero:</strong> Sistema</p>
                <p><strong>Mesa:</strong> Prueba</p>
            </div>
            
            <hr>
            <h3>ORDEN:</h3>
            
            <div>
                <p>1x Hamburguesa Clásica ........ $150.00</p>
                <p>2x Refresco Cola ............... $60.00</p>
                <p>1x Papas Fritas ................ $45.00</p>
            </div>
            
            <hr>
            <div>
                <p><strong>SUBTOTAL: .................. $255.00</strong></p>
                <p><strong>IVA (16%): ................. $40.80</strong></p>
                <p><strong>TOTAL: .................... $295.80</strong></p>
            </div>
            
            <hr>
            <div style="text-align: center;">
                <p>¡GRACIAS POR SU COMPRA!</p>
                <p>Sistema POS - ${new Date().toISOString()}</p>
            </div>
        `;
        
        // 4. Configurar opciones de impresión
        const printOptions = {
            paperWidth: 80, // mm
            fontSize: 'medium'
        };
        
        console.log("🔧 Opciones de impresión:", printOptions);
        
        // 5. Imprimir
        console.log(`\n🖨️ Paso 4: Enviando a impresora "${targetPrinter}"...`);
        console.log("⏳ Imprimiendo...");
        
        const result = await printToUSB(targetPrinter, testContent, printOptions);
        
        // 6. Mostrar resultado
        console.log("\n📋 RESULTADO:");
        if (result.success) {
            console.log("✅ ÉXITO:", result.message);
            console.log("🎯 Método usado:", result.method || 'desconocido');
            console.log("💡 La impresión debería aparecer en tu impresora ahora");
        } else {
            console.log("❌ ERROR:", result.message);
            console.log("🔧 Error técnico:", result.error);
            console.log("\n🛠️ SUGERENCIAS:");
            console.log("   1. Verifica que la impresora esté encendida");
            console.log("   2. Verifica que la impresora tenga papel");
            console.log("   3. Verifica que no haya atascos");
            console.log("   4. Intenta con otro nombre de impresora");
        }
        
        console.log("\n🧪 === FIN DE PRUEBA ===");
        
    } catch (error) {
        console.error("\n❌ ERROR CRÍTICO:", error);
        console.error("Stack:", error.stack);
        process.exit(1);
    }
}

// Mostrar ayuda si se solicita
if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(`
🖨️ Script de Prueba de Impresión POS

Uso:
  node test_pos_printing.js [nombre_impresora]

Ejemplos:
  node test_pos_printing.js POS-80
  node test_pos_printing.js "POS-80C"
  node test_pos_printing.js

Si no especificas nombre, se usará "POS-80" por defecto.
`);
    process.exit(0);
}

// Ejecutar prueba
testPOSPrinting().catch(error => {
    console.error("💥 Error no manejado:", error);
    process.exit(1);
});
