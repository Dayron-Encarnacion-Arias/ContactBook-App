const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const pinoHttp = require('pino-http');
const rateLimit = require('express-rate-limit');

// Importaciones de archivos locales
const logger = require('./utils/logger');
const { parseOrigins } = require('./config/env');
const { errorHandler, notFound } = require('./middlewares/errorHandler');
const { requestTimer } = require('./middlewares/customMiddleware');
const healthRoutes = require('./routes/healthRoutes');
const authRoutes = require('./routes/authRoutes');
const contactRoutes = require('./routes/contactRoutes');

const app = express();

// Render (y cualquier proxy) pone la IP real del cliente en X-Forwarded-For
app.set('trust proxy', 1);

// 1. Logs de cada petición en JSON (pino). Solo método, ruta y estado: ni headers ni body,
//    así nunca salen tokens ni contraseñas. /health no se registra para no llenar el log.
app.use(pinoHttp({
    logger,
    autoLogging: { ignore: (req) => req.url === '/health' },
    customLogLevel: (req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
    },
    serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
    },
}));

// 2. Middlewares Globales de terceros
app.use(helmet());
// CORS limitado a los orígenes de CORS_ORIGIN (el dominio del frontend; varios, separados por comas)
app.use(cors({ origin: parseOrigins(process.env.CORS_ORIGIN) }));
app.use(express.json());

// 3. Middlewares personalizados globales
app.use(requestTimer);

// 4. Rate Limiting (específico para contactos)
const contactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100, // Límite de 100 peticiones
    message: 'Demasiadas peticiones desde esta IP, intenta de nuevo en 15 minutos.'
});

app.get('/', (req, res) => {
    res.status(200).json({
        status: 'success',
        message: '¡La API de ContactBook está funcionando!'
    });
});

// 5. Rutas
app.use('/health', healthRoutes);
app.use('/auth', authRoutes);
app.use('/contacts', contactLimiter, contactRoutes);

// 6. Manejo de Errores (deben ir al final)
app.use(notFound);
app.use(errorHandler);

// Exportamos la app configurada
module.exports = app;
