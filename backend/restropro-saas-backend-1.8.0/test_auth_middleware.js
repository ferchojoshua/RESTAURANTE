const axios = require('axios');

async function testAuthMiddleware() {
    try {
        console.log('=== TEST MIDDLEWARE DE AUTENTICACIÓN ===\n');
        
        // 1. Login
        console.log('1. Haciendo login...');
        const loginResponse = await axios.post('http://localhost:3002/api/v1/auth/signin', {
            username: 'admin@local.test',
            password: '123456'
        });
        
        console.log('Login exitoso:', loginResponse.status === 200);
        
        if (loginResponse.status !== 200) {
            console.log('Error en login:', loginResponse.data);
            return;
        }
        
        // 2. Extraer cookies
        const cookies = loginResponse.headers['set-cookie'];
        if (!cookies) {
            console.log('No se recibieron cookies');
            return;
        }
        
        const cookieHeader = cookies.map(c => c.split(';')[0]).join('; ');
        console.log('Cookies extraídas:', cookieHeader.substring(0, 100) + '...');
        
        // 3. Test con middleware
        console.log('\n2. Probando endpoint CON middleware...');
        
        try {
            const authResponse = await axios.get('http://localhost:3002/api/v1/auth/debug-cookies-auth', {
                headers: {
                    'Cookie': cookieHeader
                }
            });
            
            console.log('✅ Middleware funcionó correctamente');
            console.log('Status:', authResponse.status);
            console.log('Token en req:', authResponse.data.debug.tokenInReq);
            console.log('Usuario en req:', authResponse.data.debug.userInReq);
            
            if (authResponse.data.debug.userInfo) {
                console.log('Usuario:', authResponse.data.debug.userInfo.username);
                console.log('Rol:', authResponse.data.debug.userInfo.role);
            }
            
        } catch (authError) {
            console.log('❌ Error en middleware:');
            console.log('Status:', authError.response?.status);
            console.log('Error:', authError.response?.data);
        }
        
        // 4. Test endpoint de printer-routing
        console.log('\n3. Probando endpoint de printer-routing...');
        
        try {
            const printerResponse = await axios.get('http://localhost:3002/api/v1/printer-routing/stations', {
                headers: {
                    'Cookie': cookieHeader
                }
            });
            
            console.log('✅ Printer routing funcionó correctamente');
            console.log('Status:', printerResponse.status);
            console.log('Estaciones encontradas:', printerResponse.data.data?.length || 0);
            
        } catch (printerError) {
            console.log('❌ Error en printer routing:');
            console.log('Status:', printerError.response?.status);
            console.log('Error:', printerError.response?.data?.message);
        }
        
    } catch (error) {
        console.error('Error general:', error.message);
    }
}

testAuthMiddleware();