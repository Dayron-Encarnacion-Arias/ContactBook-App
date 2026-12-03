const pino = require('pino');

// Logger JSON a stdout: Render (y docker compose logs) lo recogen tal cual.
// "redact" borra contraseñas, tokens y cadenas de conexión aunque lleguen a un log por error.
const logger = pino({
    level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
    base: { service: 'contactbook-api' },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
            'password',
            '*.password',
            'token',
            '*.token',
            'MONGO_URI',
            '*.MONGO_URI',
            'JWT_SECRET',
            '*.JWT_SECRET',
        ],
        censor: '[oculto]',
    },
});

module.exports = logger;
