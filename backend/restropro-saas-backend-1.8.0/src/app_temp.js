require("dotenv").config({});

const express = require("express");
const i18n = require('i18n');
const morgan = require("morgan");
const {rateLimit} = require("express-rate-limit");
const cors = require("cors");
// const path = require("path")
// const rfs = require("rotating-file-stream");
const cookieParser = require("cookie-parser");
const userAgent = require('express-useragent');
const { CONFIG, LANGUAGES } = require("./config");
const fileUpload = require("express-fileupload")
const path = require("path")

// routes import
const authRoutes = require("./routes/auth.routes");
const settingsRoutes = require("./routes/settings.routes");
const customerRoutes = require("./routes/customer.routes");
const reservationRoutes = require("./routes/reservation.routes");
const userRoutes = require("./routes/user.routes");
const menuItemRoutes = require("./routes/menu_item.routes");
const posRoutes = require("./routes/pos.routes");
const kitchenRoutes = require("./routes/kitchen.routes")
const ordersRoutes = require("./routes/orders.routes")
const invoiceRoutes = require("./routes/invoice.routes")
const dashboardRoutes = require("./routes/dashboard.routes")
const reportsRoutes = require("./routes/reports.routes")
const qrMenuRoutes = require("./routes/qrmenu.routes")
const feedbackRoutes = require("./routes/feedback.routes")
const superAdminRoutes = require("./routes/superadmin.routes")
const inventoryRoutes = require("./routes/inventory.routes");
const usbPrinterRoutes = require("./routes/usb_printer.routes");

// COMENTADO TEMPORALMENTE PARA ESTABILIZAR SERVIDOR
// const cashRegisterRoutes = require("./routes/cash_register.routes");
const splitBillRoutes = require("./routes/split_bill.routes");
const printerRoutingRoutes = require("./routes/printer_routing.routes");
const printerAgentRoutes = require("./routes/printer_agent.routes");
// routes import


const app = express();

app.use(cookieParser());
app.use(i18n.init);

// Configurar el middleware express.Router() antes de los otros middlewares
const router = express.Router();
app.use('/api/v1', router);

/**
 * Middlewares
 * */
// create write stream for logs
// const accessLogStream = rfs.createStream("access.log", {
//   interval: '1d',
//   path: path.join(__dirname, '../log')
// })

// const limiter = rateLimit({
//   max: 1000,
//   windowMs: 60000,
//   legacyHeaders: false,
//   standardHeaders: true,
//   message: "You exceeded limits! hold on",
// });


// CORS allow-list: FRONTEND_DOMAIN plus optional extra origins via env
var corsWhitelist = [CONFIG.FRONTEND_DOMAIN];
try {
  const extraOrigins = (process.env.CORS_EXTRA_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  corsWhitelist = corsWhitelist.concat(extraOrigins);
} catch (_) {}

var corsOptions = {
  credentials: true,
  origin: function (origin, callback) {
    const isLocalhost = !!origin && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
    if (!origin || corsWhitelist.indexOf(origin) !== -1 || isLocalhost) {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
};

i18n.configure({
  locales: LANGUAGES,
  directory: path.join(__dirname, '../translations' , 'locales'),
  defaultLocale: 'es',
  cookie: 'lang',
  queryParameter: 'lang',
});

app.use(cors(corsOptions));
app.use(userAgent.express());
app.use('/api/v1/auth/stripe-webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
// app.use(morgan("combined", {stream: accessLogStream}));
app.use(fileUpload({
  preserveExtension: true,
  safeFileNames: true,
  useTempFiles: true,
  tempFileDir: path.join(__dirname, "../tmp")
}))
app.use("/public", express.static(path.join(__dirname, "../public")))
app.use(morgan("tiny"));
// app.use(limiter);
/**
 * Middlewares
 * */


// routes
router.use("/auth", authRoutes);
router.use("/settings", settingsRoutes);
router.use("/customers", customerRoutes);
router.use("/reservations", reservationRoutes);
router.use("/users", userRoutes);
router.use("/menu-items", menuItemRoutes);
router.use("/pos", posRoutes);
router.use("/kitchen", kitchenRoutes);
router.use("/orders", ordersRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/reports", reportsRoutes);
router.use("/qrmenu", qrMenuRoutes);
router.use("/feedback", feedbackRoutes);
router.use("/superadmin", superAdminRoutes);
router.use("/inventory", inventoryRoutes);
router.use("/usb-printer", usbPrinterRoutes);

// COMENTADO TEMPORALMENTE PARA ESTABILIZAR SERVIDOR
// router.use("/cash-register", cashRegisterRoutes);
router.use("/split-bill", splitBillRoutes);
router.use("/printer-routing", printerRoutingRoutes);
router.use("/printer-agent", printerAgentRoutes);
// routes

// Endpoint de salud en /api/v1/health (dentro del router con prefijo /api/v1)
router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime(), timestamp: Date.now() });
});

// Endpoint de salud adicional directo en /api/health para compatibilidad con Nginx/monitores
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime(), timestamp: Date.now() });
});

// Endpoints mínimos temporales para evitar 404 en el frontend
// Endpoints temporales eliminados: ahora cubiertos por /api/v1/printer-routing mediante printerRoutingRoutes.

app.get("/", (req, res)=>{
  res.send("⚡️ API Temporal - Nuevas funciones en desarrollo");
});


module.exports = app;
