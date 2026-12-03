// Cargar variables de entorno primero (en Render llegan del panel; el .env es solo para local)
require('dotenv').config({ quiet: true });

const logger = require('./utils/logger');
const { findMissingEnv } = require('./config/env');

// Validar el entorno antes de cargar nada más: si falta algo, la API no arranca
const missing = findMissingEnv();
if (missing.length > 0) {
    // Solo los nombres de las variables, nunca sus valores
    logger.fatal({ missing }, 'Faltan variables de entorno obligatorias');
    process.exit(1);
}

const mongoose = require('mongoose');
const app = require('./app');
const connectDB = require('./data/db');
const seedAdmin = require('./data/seed');

// Render asigna el puerto en process.env.PORT
const PORT = Number(process.env.PORT) || 3000;

const start = async () => {
    try {
        // Primero la base de datos, luego el servidor
        await connectDB();
        await seedAdmin();

        const server = app.listen(PORT, () => {
            logger.info({ port: PORT, env: process.env.NODE_ENV || 'development' }, 'Servidor escuchando');
        });

        // Render manda SIGTERM al reemplazar la instancia: se cierra con orden
        const shutdown = (signal) => {
            logger.info({ signal }, 'Cerrando el servidor');
            server.close(async () => {
                await mongoose.connection.close();
                process.exit(0);
            });
        };
        process.on('SIGTERM', shutdown);
        process.on('SIGINT', shutdown);
    } catch (error) {
        logger.fatal({ err: { name: error.name, message: error.message } }, 'No se pudo iniciar el servidor');
        process.exit(1);
    }
};

start();
