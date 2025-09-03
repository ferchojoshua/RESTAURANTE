const { CONFIG } = require("./index")

const mySqlPromise = require("mysql2/promise");

// Enable SSL only when explicitly requested via env to avoid local XAMPP errors
const shouldUseSSL = (process.env.DATABASE_SSL || "false").toLowerCase() === "true";

const connectionUri = shouldUseSSL
  ? `${CONFIG.DATABASE_URL}?ssl={"rejectUnauthorized":false}&multipleStatements=true&dateStrings=false&waitForConnections=true&connectionLimit=99&enableKeepAlive=true&keepAliveInitialDelay=10000`
  : `${CONFIG.DATABASE_URL}?multipleStatements=true&dateStrings=false&waitForConnections=true&connectionLimit=99&enableKeepAlive=true&keepAliveInitialDelay=10000`;

const pool = mySqlPromise.createPool(connectionUri);

console.log(`DB Pool Created.`);

exports.getMySqlPromiseConnection = async () => {
  try {
    return await pool.getConnection();
  } catch (error) {
    console.error("Pool Connection Error: =======>");
    console.error(error);
    throw error;
  }
};
