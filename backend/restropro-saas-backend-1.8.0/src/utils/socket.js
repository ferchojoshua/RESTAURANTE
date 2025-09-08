const { Server } = require("socket.io");

let io = null;

function initializeSocket(server) {
  // Obtener la lista de orígenes permitidos
  const { CONFIG } = require("../config");
  var corsWhitelist = [CONFIG.FRONTEND_DOMAIN, 'https://restlimonysal.yeradsystems.com'];
  try {
    const extraOrigins = (process.env.CORS_EXTRA_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    corsWhitelist = corsWhitelist.concat(extraOrigins);
  } catch (_) {}

  io = new Server(server, {
    cors: {
      origin: function (origin, callback) {
        const isLocalhost = origin && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
        // IMPORTANTE: En desarrollo permite localhost, en producción solo dominios en whitelist
        if (!origin || corsWhitelist.indexOf(origin) !== -1 || (process.env.NODE_ENV !== 'production' && isLocalhost)) { // CAMBIO PRODUCCIÓN
          callback(null, true);
        } else {
          console.log('Socket.IO - CORS bloqueado para origen:', origin);
          console.log('Socket.IO - Orígenes permitidos:', corsWhitelist);
          callback(new Error("Not allowed by CORS"));
        }
      },
      methods: ["GET", "POST", "OPTIONS"],
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization", "x-agent-token"]
    },
    transports: ['websocket', 'polling']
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
