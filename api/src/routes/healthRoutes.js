const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

// Tiempo máximo para el ping a MongoDB antes de dar la base por caída
const PING_TIMEOUT_MS = 2000;

const pingMongo = () => {
    // readyState 1 = conectado; si no, ni se intenta el ping
    if (mongoose.connection.readyState !== 1) {
        return Promise.reject(new Error('sin conexión'));
    }
    const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('timeout')), PING_TIMEOUT_MS).unref()
    );
    return Promise.race([mongoose.connection.db.admin().ping(), timeout]);
};

// GET /health: 200 si MongoDB responde, 503 si no (Render y el monitor de uptime lo usan)
router.get('/', async (req, res) => {
    const body = {
        // Commit que está corriendo (lo hornea cd.yml en la imagen): sirve para el rollback
        version: (process.env.GIT_SHA || 'local').slice(0, 7),
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
    };

    try {
        await pingMongo();
        res.status(200).json({ status: 'ok', db: 'up', ...body });
    } catch (error) {
        req.log?.warn({ reason: error.message }, 'health: MongoDB no responde');
        res.status(503).json({ status: 'error', db: 'down', ...body });
    }
});

module.exports = router;
