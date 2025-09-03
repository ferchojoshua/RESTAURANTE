const app = require("./src/app");
const { createServer } = require("http");
const { CONFIG } = require("./src/config");
const { bootstrapSuperAdminIfEnabled } = require("./src/utils/bootstrap");
const { initializeSocket } = require("./src/utils/socket"); // 👈 Importar

const PORT = process.env.PORT || 3000;

const httpServer = createServer(app);
const io = initializeSocket(httpServer); // 👈 Inicializar

httpServer.listen(PORT, async () => {
  await bootstrapSuperAdminIfEnabled();
  console.log(`🚀 Servidor corriendo en el puerto: ${PORT}`);
});