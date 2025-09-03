const { exec } = require('child_process');
const { promisify } = require('util');

const execAsync = promisify(exec);

async function testDetection() {
    try {
        console.log("🧪 Probando detección de impresoras...");
        
        const { stdout } = await execAsync(
            `powershell -Command "Get-WmiObject -Class Win32_Printer | Select-Object Name, PortName | ConvertTo-Json"`
        );

        console.log("📋 Salida:", stdout);
        
        const printers = JSON.parse(stdout);
        console.log("✅ Impresoras detectadas:", printers.length);
        
        printers.forEach((printer, i) => {
            console.log(`${i + 1}. ${printer.Name} (${printer.PortName})`);
        });
        
    } catch (error) {
        console.error("❌ Error:", error.message);
    }
}

testDetection();

