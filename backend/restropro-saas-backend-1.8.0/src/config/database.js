const mysql = require('mysql2');
const { CONFIG } = require('./index');

// Enable SSL only when explicitly requested via env to avoid local XAMPP errors
const shouldUseSSL = (process.env.DATABASE_SSL || "false").toLowerCase() === "true";

// Parse the DATABASE_URL if it's a connection string
let connectionOptions = {};

if (CONFIG.DATABASE_URL && CONFIG.DATABASE_URL.includes('mysql://')) {
  // It's a connection string, we'll use it directly in createPool
  // The mysql.db.js file handles this case
} else {
  // Use individual connection parameters
  connectionOptions = {
    host: process.env.DATABASE_HOST,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    port: process.env.DATABASE_PORT || 3306,
    multipleStatements: true,
    dateStrings: false
  };

  // Add SSL configuration if needed
  if (shouldUseSSL) {
    connectionOptions.ssl = {
      rejectUnauthorized: false
    };
  }
}

// Create connection pool
const pool = CONFIG.DATABASE_URL && CONFIG.DATABASE_URL.includes('mysql://') ?
  mysql.createPool(CONFIG.DATABASE_URL) :
  mysql.createPool(connectionOptions);

console.log('Database connection pool created');

module.exports = pool;