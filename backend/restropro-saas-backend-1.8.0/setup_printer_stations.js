#!/usr/bin/env node

/**
 * Script para configurar automáticamente las estaciones de impresión
 * Uso: node setup_printer_stations.js
 */

const { getMySqlPromiseConnection } = require('./src/config/mysql.db');

async function setupPrinterStations() {
    const conn = await getMySqlPromiseConnection();
    
    try {
        console.log("🔧 === CONFIGURACIÓN AUTOMÁTICA DE ESTACIONES ===");
        
        // 1. Verificar estaciones existentes
        console.log("\n📋 Paso 1: Verificando estaciones existentes...");
        const [stations] = await conn.query(`
            SELECT id, station_name, station_type, connection_type, usb_printer_name 
            FROM printer_stations 
            ORDER BY station_type
        `);
        
        console.log(`✅ ${stations.length} estaciones encontradas:`);
        stations.forEach((station, i) => {
            console.log(`   ${i + 1}. ${station.station_name} (${station.station_type}) - ${station.connection_type || 'network'} - ${station.usb_printer_name || 'sin impresora'}`);
        });
        
        // 2. Configuraciones recomendadas
        const printerConfigs = {
            'kitchen': {
                connection_type: 'usb',
                usb_printer_name: 'POS-80',
                paper_width: 80,
                font_size: 'medium'
            },
            'bar': {
                connection_type: 'usb', 
                usb_printer_name: 'POS-80C',
                paper_width: 80,
                font_size: 'medium'
            },
            'receipt': {
                connection_type: 'usb',
                usb_printer_name: 'POS-58',
                paper_width: 58,
                font_size: 'small'
            },
            'general': {
                connection_type: 'usb',
                usb_printer_name: 'POS-80',
                paper_width: 80,
                font_size: 'medium'
            }
        };
        
        // 3. Actualizar estaciones
        console.log("\n🔄 Paso 2: Actualizando configuraciones...");
        
        for (const station of stations) {
            const config = printerConfigs[station.station_type];
            
            if (config) {
                console.log(`🔧 Configurando "${station.station_name}" (${station.station_type})...`);
                console.log(`   - Connection Type: ${config.connection_type}`);
                console.log(`   - USB Printer: ${config.usb_printer_name}`);
                console.log(`   - Paper Width: ${config.paper_width}mm`);
                
                await conn.query(`
                    UPDATE printer_stations 
                    SET connection_type = ?, 
                        usb_printer_name = ?,
                        paper_width = ?,
                        font_size = ?,
                        updated_at = NOW()
                    WHERE id = ?
                `, [
                    config.connection_type,
                    config.usb_printer_name, 
                    config.paper_width,
                    config.font_size,
                    station.id
                ]);
                
                console.log(`✅ "${station.station_name}" configurada exitosamente`);
            } else {
                console.log(`⚠️ No hay configuración para tipo: ${station.station_type}`);
            }
        }
        
        // 4. Verificar configuración final
        console.log("\n📋 Paso 3: Verificando configuración final...");
        const [updatedStations] = await conn.query(`
            SELECT id, station_name, station_type, connection_type, usb_printer_name, paper_width, font_size
            FROM printer_stations 
            ORDER BY station_type
        `);
        
        console.log("✅ Configuración final:");
        updatedStations.forEach((station, i) => {
            const status = station.usb_printer_name ? '✅' : '❌';
            console.log(`   ${status} ${station.station_name} (${station.station_type})`);
            console.log(`      - Conexión: ${station.connection_type}`);
            console.log(`      - Impresora: ${station.usb_printer_name || 'NO CONFIGURADA'}`);
            console.log(`      - Papel: ${station.paper_width}mm`);
            console.log(`      - Fuente: ${station.font_size}`);
        });
        
        // 5. Resumen
        const configuredCount = updatedStations.filter(s => s.usb_printer_name).length;
        console.log(`\n🎯 RESUMEN:`);
        console.log(`   - Total estaciones: ${updatedStations.length}`);
        console.log(`   - Configuradas: ${configuredCount}`);
        console.log(`   - Sin configurar: ${updatedStations.length - configuredCount}`);
        
        if (configuredCount === updatedStations.length) {
            console.log("\n🎉 ¡TODAS LAS ESTACIONES CONFIGURADAS EXITOSAMENTE!");
            console.log("💡 Ahora las órdenes deberían imprimir directamente en las impresoras USB");
        } else {
            console.log("\n⚠️ Algunas estaciones necesitan configuración manual");
        }
        
        console.log("\n🔧 === CONFIGURACIÓN COMPLETADA ===");
        
    } catch (error) {
        console.error("\n❌ ERROR:", error);
        throw error;
    } finally {
        conn.release();
    }
}

// Mostrar ayuda
if (process.argv.includes('--help') || process.argv.includes('-h')) {
    console.log(`
🔧 Script de Configuración de Estaciones de Impresión

Este script configura automáticamente las estaciones con impresoras USB:

- Cocina Principal → POS-80 (80mm)
- Barra/Bar → POS-80C (80mm)  
- Impresora Recibos → POS-58 (58mm)
- General → POS-80 (80mm)

Uso:
  node setup_printer_stations.js

¡IMPORTANTE! 
Asegúrate de que las impresoras estén instaladas en Windows antes de ejecutar.
`);
    process.exit(0);
}

// Ejecutar configuración
setupPrinterStations().catch(error => {
    console.error("💥 Error crítico:", error);
    process.exit(1);
});

