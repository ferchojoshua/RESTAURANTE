const bcrypt = require("bcrypt");
const { getMySqlPromiseConnection } = require("../config/mysql.db");

async function bootstrapSuperAdminIfEnabled() {
    try {
        const shouldCreate = (process.env.AUTO_CREATE_SUPERADMIN || "false").toLowerCase() === "true";
        if (!shouldCreate) return;

        const email = process.env.SUPERADMIN_EMAIL || "admin@local.test";
        const plainPassword = process.env.SUPERADMIN_PASSWORD || "admin123";
        const name = process.env.SUPERADMIN_NAME || "Admin Local";
        const saltRounds = parseInt(process.env.PASSWORD_SALT || "10", 10);

        const encryptedPassword = await bcrypt.hash(plainPassword, saltRounds);

        const conn = await getMySqlPromiseConnection();
        try {
            const sql = `
                INSERT INTO superadmins (email, password, name)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    password = VALUES(password),
                    name = VALUES(name);
            `;
            await conn.query(sql, [email, encryptedPassword, name]);
            console.log(`[bootstrap] SuperAdmin asegurado: ${email}`);
        } finally {
            conn.release();
        }
    } catch (error) {
        console.error("[bootstrap] Error creando SuperAdmin:");
        console.error(error);
    }
}

module.exports = { bootstrapSuperAdminIfEnabled };


