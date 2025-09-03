const { Server } = require("socket.io");

let io = null;

function initializeSocket(server) {
  io = new Server(server, {
    cors: {
      origin: "*", // Cambiar en producción
      methods: ["GET", "POST"]
    }
  });

  io.on("connection", (socket) => {
    console.log("🔌 Nuevo cliente conectado:", socket.id);

    // Unirse a una sala específica del tenant
    socket.on('join_tenant_room', (tenantId) => {
      socket.join(`tenant_${tenantId}`);
      console.log(`✅ Cliente ${socket.id} se unió a la sala del tenant ${tenantId}`);
    });
  });

  return io;
}

function getSocketInstance() {
  if (!io) {
    throw new Error("Socket.io no ha sido inicializado.");
  }
  return io;
}

module.exports = {
  initializeSocket,
  getSocketInstance,
};
