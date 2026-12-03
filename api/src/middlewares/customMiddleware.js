// Middleware personalizado: marca la hora de la petición (el log lo hace pino-http) y middleware de ruta
const requestTimer = (req, res, next) => {
    req.requestTime = new Date().toISOString();
    next();
};

const requireCustomHeader = (req, res, next) => {
    if (!req.headers['x-api-client']) {
        return res.status(400).json({ error: 'Falta el header x-api-client' });
    }
    next();
};

module.exports = { requestTimer, requireCustomHeader };