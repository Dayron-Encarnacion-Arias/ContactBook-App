import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { findMissingEnv, parseOrigins, REQUIRED } from '../src/config/env.js';

describe('GET /health', () => {
    it('responde 503 cuando MongoDB no está conectado', async () => {
        // En los tests no hay base de datos: el health debe avisar que está caída
        const res = await request(app).get('/health');

        expect(res.status).toBe(503);
        expect(res.body).toMatchObject({ status: 'error', db: 'down' });
    });
});

describe('validación de variables de entorno', () => {
    const completo = {
        MONGO_URI: 'mongodb://localhost/x',
        JWT_SECRET: 's',
        ADMIN_EMAIL: 'a@b.c',
        ADMIN_PASSWORD: 'p',
        CORS_ORIGIN: 'https://ejemplo.vercel.app',
    };

    it('no falta nada si están todas', () => {
        expect(findMissingEnv(completo)).toEqual([]);
    });

    it('detecta las que faltan o están vacías', () => {
        expect(findMissingEnv({ ...completo, JWT_SECRET: undefined, MONGO_URI: '  ' }))
            .toEqual(['MONGO_URI', 'JWT_SECRET']);
    });

    it('sin entorno, faltan todas', () => {
        expect(findMissingEnv({})).toEqual(REQUIRED);
    });
});

describe('CORS', () => {
    it('separa varios orígenes y quita la barra final', () => {
        expect(parseOrigins('https://a.vercel.app/, http://localhost:8080'))
            .toEqual(['https://a.vercel.app', 'http://localhost:8080']);
    });

    it('no permite un origen que no está en la lista', async () => {
        const res = await request(app).get('/').set('Origin', 'https://intruso.com');
        expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
});
