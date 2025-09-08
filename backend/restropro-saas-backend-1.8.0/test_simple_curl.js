const { exec } = require('child_process');

// Primero hacer login
const loginCommand = `curl -X POST http://localhost:3002/api/v1/auth/signin -H "Content-Type: application/x-www-form-urlencoded" -d "username=admin@local.test&password=123456" -c cookies.txt`;

console.log('Haciendo login...');
exec(loginCommand, (error, stdout, stderr) => {
    if (error) {
        console.error('Error en login:', error);
        return;
    }
    
    console.log('Respuesta del login:', stdout);
    
    // Ahora probar el endpoint de category assignments
    const testCommand = `curl -X GET "http://localhost:3002/api/v1/printer-routing/assignments?tenant_id=16" -b cookies.txt`;
    
    console.log('\nProbando endpoint de category assignments...');
    exec(testCommand, (error2, stdout2, stderr2) => {
        if (error2) {
            console.error('Error en endpoint:', error2);
            return;
        }
        
        console.log('Respuesta del endpoint:', stdout2);
        
        // Limpiar cookies
        exec('del cookies.txt', () => {});
    });
});