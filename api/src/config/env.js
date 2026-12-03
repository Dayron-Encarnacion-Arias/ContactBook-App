// Validación de las variables de entorno: la API no arranca si falta alguna
const REQUIRED = ['MONGO_URI', 'JWT_SECRET', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'CORS_ORIGIN'];

// Devuelve los nombres de las variables que faltan o están vacías (nunca sus valores)
const findMissingEnv = (env = process.env) =>
    REQUIRED.filter((name) => !env[name] || !String(env[name]).trim());

// Lista de orígenes permitidos por CORS, separados por comas en CORS_ORIGIN
const parseOrigins = (value = '') =>
    value.split(',').map((origin) => origin.trim().replace(/\/$/, '')).filter(Boolean);

module.exports = { REQUIRED, findMissingEnv, parseOrigins };
