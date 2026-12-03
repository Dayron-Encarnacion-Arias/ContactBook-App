const mongoose = require('mongoose');
const logger = require('../utils/logger');

// Conexión a MongoDB: la URI llega por variable de entorno (en Docker apunta a mongo:27017,
// en producción a MongoDB Atlas). La URI nunca se escribe en los logs: lleva la contraseña.
const connectDB = async () => {
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    logger.info({ db: mongoose.connection.name }, 'Conectado a MongoDB');

    mongoose.connection.on('disconnected', () => logger.warn('MongoDB desconectado'));
    mongoose.connection.on('reconnected', () => logger.info('MongoDB reconectado'));
};

module.exports = connectDB;
