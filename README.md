# ContactBook

Libreta de contactos con **React** (frontend), **Node.js + Express** (API) y **MongoDB** (base de datos). Corre en local con Docker Compose y en producción en Vercel, Render y MongoDB Atlas, con despliegue automático en cada merge a `main`.

[![CI](https://github.com/Dayron-Encarnacion-Arias/ContactBook-App/actions/workflows/ci.yml/badge.svg)](https://github.com/Dayron-Encarnacion-Arias/ContactBook-App/actions/workflows/ci.yml)
[![CD](https://github.com/Dayron-Encarnacion-Arias/ContactBook-App/actions/workflows/cd.yml/badge.svg)](https://github.com/Dayron-Encarnacion-Arias/ContactBook-App/actions/workflows/cd.yml)

## URLs públicas

| Qué | URL |
|---|---|
| Frontend (Vercel) | https://contactbook-eight.vercel.app |
| API (Render) | https://contactbook-api-71ge.onrender.com |
| Salud de la API | https://contactbook-api-71ge.onrender.com/health |
| Página de estado (UptimeRobot) | https://stats.uptimerobot.com/MKxMSF8mEC |

> La API está en el plan gratuito de Render: si pasa un rato sin tráfico se duerme y la primera petición tarda unos 30-50 s. El monitor de uptime la consulta cada 5 minutos, así que casi siempre está despierta.

## Levantar el proyecto en local

Requisitos: [Docker Desktop](https://www.docker.com/products/docker-desktop/) (o Docker Engine) con **Docker Compose v2**, Git y los puertos **3000** y **8080** libres. No hace falta instalar Node ni MongoDB.

```bash
# 1. Clonar el repositorio
git clone https://github.com/Dayron-Encarnacion-Arias/ContactBook-App.git
cd ContactBook-App

# 2. Crear el .env a partir de la plantilla (y cambiar los valores)
cp .env.example .env          # en PowerShell: Copy-Item .env.example .env

# 3. Construir las imágenes y levantar los tres servicios
docker compose up -d --build

# 4. Comprobar el estado (los tres deben salir "healthy")
docker compose ps
```

| Servicio | URL | Descripción |
|---|---|---|
| web | http://localhost:8080 | Frontend en React servido por Nginx (sin root) |
| api | http://localhost:3000 | API REST; `GET /health` dice si está sana |
| mongo | — | Sin puerto publicado: solo accesible dentro de la red de Compose como `mongo:27017` |

El orden de arranque lo controlan los healthchecks: la API espera a que Mongo esté `healthy` y el web espera a que la API lo esté. Al iniciar, la API siembra el usuario admin con `ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`.

```bash
docker compose logs -f api   # logs de la API (JSON)
docker compose down          # detener (los datos de Mongo se conservan en el volumen)
docker compose down -v       # detener y BORRAR los datos (elimina el volumen mongo-data)
```

## Arquitectura en producción

```mermaid
flowchart LR
    U[Usuario] -->|https| V[Vercel<br/>frontend React]
    V -->|fetch https · VITE_API_URL| R[Render<br/>API Node.js<br/>imagen de GHCR]
    R -->|mongodb+srv · usuario propio| A[(MongoDB Atlas)]
    M[Monitor de uptime] -->|GET /health cada 5 min| R
    M --> S[Página de estado]
```

| Pieza | Dónde | Detalles |
|---|---|---|
| Base de datos | MongoDB Atlas (M0) | Base `contactbook`; usuario `contactbook-app` con permiso `readWrite` solo sobre esa base |
| API | Render (Web Service desde imagen) | Imagen `ghcr.io/dayron-encarnacion-arias/contactbook-api`; escucha en `process.env.PORT`; Health Check Path `/health` |
| Frontend | Vercel | Root Directory `web/`, preset Vite; `VITE_API_URL` apunta a la API en https; `web/vercel.json` reescribe las rutas de React Router a `index.html` |
| CORS | API | Solo acepta el dominio del frontend (`CORS_ORIGIN`); cualquier otro origen no recibe la cabecera `Access-Control-Allow-Origin` |
| Monitor | UptimeRobot | Monitor HTTP sobre `/health`, alerta por correo y página de estado pública |

## Pipeline CI/CD

```mermaid
flowchart LR
    PR[Pull request] --> CI[ci.yml<br/>lint · tests · build · docker]
    CI -->|checks en verde| MG[Merge a main]
    MG --> CD[cd.yml<br/>publica imágenes en GHCR]
    CD -->|deploy hook + imgURL sha-…| RD[Render]
    RD --> HC{/health con la<br/>versión nueva}
    MG -->|integración Git| VC[Vercel]
```

### En cada pull request hacia `main` (`ci.yml`)

| Job | Qué hace |
|---|---|
| `api` | `npm ci`, `npm run lint` (ESLint) y `npm test` (Vitest + Supertest) en `api/` |
| `web` | `npm ci`, `npm run lint`, `npm test` y `npm run build` en `web/` |
| `docker` | Cuando `api` y `web` pasan, construye las imágenes con `docker compose build` |

`main` está protegida: exige pull request, que `api`, `web` y `docker` estén en verde y bloquea el force push. Un PR con un check en rojo no se puede fusionar.

### Al hacer merge a `main` o crear un tag `v*.*.*` (`cd.yml`)

1. **`publish`**: una matriz construye y publica las dos imágenes en GitHub Container Registry, con caché de capas `type=gha`:
   - `ghcr.io/dayron-encarnacion-arias/contactbook-api`
   - `ghcr.io/dayron-encarnacion-arias/contactbook-web`

   | Evento | Tags publicados |
   |---|---|
   | Merge a `main` | `sha-<commit>` y `latest` |
   | Tag de Git `v1.0.0` | `1.0.0` y `1.0` |

2. **`deploy (render)`** (solo en `main`): llama al deploy hook de Render con `imgURL=…:sha-<commit>`, así Render despliega exactamente la imagen recién publicada. Después espera a que `GET /health` responda `200` con `"version": "<commit>"`; si en 10 minutos no lo hace, el job falla.
3. **Vercel** despliega el frontend por su cuenta: está conectado al repositorio y publica cada push a `main` (y crea una vista previa en cada PR).

### Secrets y variables

| Nombre | Tipo | Dónde | Uso |
|---|---|---|---|
| `GITHUB_TOKEN` | token automático | GitHub Actions | Login a GHCR; no hay tokens personales en el repositorio |
| `RENDER_DEPLOY_HOOK_URL` | secret | GitHub › Settings › Secrets and variables › Actions | URL del deploy hook de Render (lleva una clave: nunca se imprime) |
| `VITE_API_URL` | variable | GitHub › Variables, y Vercel › Environment Variables | URL https de la API; se incrusta al compilar el frontend |
| `API_URL` | variable | GitHub › Variables | URL de la API para comprobar `/health` tras el deploy |

## Operación

- **Validación al arrancar**: la API comprueba `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `CORS_ORIGIN` antes de hacer nada. Si falta alguna, escribe un log `fatal` con los **nombres** de las que faltan (nunca sus valores) y termina con código 1, así Render marca el deploy como fallido y mantiene la versión anterior.
- **Logs estructurados**: [pino](https://getpino.io) escribe una línea JSON por evento en stdout. Las peticiones se registran con método, ruta, estado y duración, sin headers ni body. Además, `redact` oculta cualquier `password`, `token`, `authorization`, `MONGO_URI` o `JWT_SECRET` que llegara a un log. `/health` no se registra para no llenar el log con las consultas del monitor.

  ```json
  {"level":30,"time":"2026-12-03T18:40:12.031Z","service":"contactbook-api","req":{"id":7,"method":"GET","url":"/contacts"},"res":{"statusCode":200},"responseTime":41,"msg":"request completed"}
  ```

- **`GET /health`**: hace un `ping` a MongoDB (con 2 s de límite).

  | Estado | Respuesta |
  |---|---|
  | Sana | `200 {"status":"ok","db":"up","version":"abc1234","uptime":…}` |
  | Mongo caído | `503 {"status":"error","db":"down",…}` |

  Lo usan el healthcheck de Docker Compose, el **Health Check Path** de Render (si falla, Render no da por bueno el deploy y reinicia la instancia) y el monitor de uptime.
- **Apagado ordenado**: con `SIGTERM` (Render lo envía al reemplazar la instancia) la API deja de aceptar conexiones, termina las que tiene y cierra Mongo.

## Runbook

### ¿Está sana?

1. Abre la **página de estado** (arriba, en URLs públicas) o https://contactbook-api-71ge.onrender.com/health.
2. `200` con `"db":"up"`: todo bien. `503` con `"db":"down"`: la API vive pero no llega a Atlas (mira Atlas: clúster pausado, usuario o Network Access). Sin respuesta: la instancia está caída o despertando (espera un minuto y mira los logs).

### ¿Dónde veo los logs?

| Qué | Dónde |
|---|---|
| API en producción | Render › servicio `contactbook-api` › **Logs** (en vivo; se pueden filtrar por texto, p. ej. `"level":50` para errores) |
| Deploys de la API | Render › **Events** |
| Frontend | Vercel › proyecto › **Deployments** (logs de build) y **Logs** (runtime) |
| Pipeline | GitHub › **Actions** (CI y CD) |
| Base de datos | Atlas › clúster › **Monitoring** |
| Local | `docker compose logs -f api` |

Niveles de pino: `30` info, `40` warn, `50` error, `60` fatal.

### ¿Cómo hago rollback?

**API** (de más rápida a más lenta):

1. **Render › Events**: busca el último deploy bueno y pulsa **Rollback**. Tarda 1-2 minutos.
2. **Por imagen**: cada merge deja una imagen `sha-<commit>` en GHCR. En Render › Settings › **Image URL**, cambia `:latest` o el tag actual por `:sha-<commit bueno>` y pulsa **Manual Deploy**.
3. **Por código**: `git revert <commit malo>`, abre un PR y fusiónalo. El pipeline vuelve a desplegar la versión corregida.

Para confirmar qué versión corre: `GET /health` → campo `version`.

**Frontend**: Vercel › **Deployments** › el último deploy bueno › menú `⋯` › **Instant Rollback** (o **Promote to Production**).

> Un rollback manual en Render o Vercel se pisa con el próximo merge a `main`: si el fallo está en el código, haz también el `git revert`.

### Cambiar un secreto

- **Contraseña de Atlas**: Atlas › Database Access › `contactbook-app` › Edit password → actualiza `MONGO_URI` en Render › Environment (Render redespliega solo).
- **`JWT_SECRET`**: cámbialo en Render › Environment; las sesiones abiertas caducan y hay que volver a entrar.
- **Deploy hook**: Render › Settings › Deploy Hook › **Regenerate** → actualiza el secret `RENDER_DEPLOY_HOOK_URL` en GitHub.

## Variables de entorno

Todas están en [`.env.example`](.env.example); el `.env` real está en `.gitignore` y nunca se sube. En producción no hay `.env`: cada valor se carga en el panel de Render o de Vercel.

| Variable | Uso |
|---|---|
| `MONGO_USER`, `MONGO_PASSWORD` | (local) Usuario root que crea Mongo la primera vez y con el que se conecta la API |
| `MONGO_DB` | (local) Nombre de la base de datos |
| `MONGO_URI` | (Render) Cadena de conexión `mongodb+srv://` de Atlas, con el usuario de la app |
| `JWT_SECRET` | Secreto para firmar los tokens |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Usuario admin sembrado al iniciar la API |
| `CORS_ORIGIN` | Origen(es) del frontend que pueden llamar a la API, separados por comas |
| `LOG_LEVEL` | Nivel de los logs (`info` por defecto) |
| `PORT` | Puerto de la API; en Render lo pone la plataforma |
| `VITE_API_URL` | URL de la API vista desde el navegador; se incrusta al compilar React |

> Si cambias `MONGO_USER` o `MONGO_PASSWORD` después del primer arranque local, borra el volumen (`docker compose down -v`): Mongo solo crea el usuario root cuando la carpeta de datos está vacía.

## Estructura

```
├── .github/workflows/
│   ├── ci.yml           # lint, tests, build e imágenes en cada PR
│   └── cd.yml           # publica en GHCR y despliega en Render
├── api/                 # API Node.js + Express + Mongoose
│   ├── Dockerfile       # multi-stage, node:22-alpine, USER node
│   └── src/
│       ├── config/env.js        # validación de variables al arrancar
│       ├── utils/logger.js      # pino (JSON, con redact)
│       └── routes/healthRoutes.js
├── web/                 # Frontend React + Vite
│   ├── Dockerfile       # multi-stage: build con Node, Nginx sin root
│   ├── nginx.conf
│   └── vercel.json      # rutas de React Router en Vercel
├── docs/                # Capturas de las tareas
├── docker-compose.yml
└── .env.example
```

## Endpoints de la API

- `GET /health` (salud de la API y de MongoDB)
- `POST /auth/register` (público)
- `POST /auth/login` (público, devuelve el token)
- `GET /contacts` (público, requiere el header `x-api-client`)
- `GET /contacts/:id` (público)
- `POST /contacts` (requiere token)
- `PUT /contacts/:id` (requiere token)
- `DELETE /contacts/:id` (requiere token y rol `admin`)

## El diseño: la puerta de la nevera

La interfaz imita la puerta de la nevera, donde en casa se pegan los números que importan:

- Cada contacto es una nota sostenida por un **imán del color de su categoría** (azul personal, ámbar trabajo, magenta otro), con la inicial grabada.
- **Esmaltes** (temas): Menta, Mantequilla, Cereza y Medianoche, más un dial **«A tu gusto»** que repinta toda la página en vivo. Toda la paleta sale de tres números OKLCH, y el cambio de esmalte se «vierte» de arriba abajo.
- Al **buscar o filtrar**, las notas que no coinciden se despegan y caen y las demás se reacomodan (View Transitions).
- Las **palabras guía** fijas arriba muestran el primer y el último nombre a la vista, como en un diccionario.
- Lo **recién pegado** queda marcado hasta que lo ves.
- Respeta `prefers-reduced-motion`.

## Capturas

- [`docs/capturas/`](docs/capturas/): `docker compose ps` con los tres servicios `healthy` y la app en local con sus temas.
- [`docs/capturas tarea 2/`](<docs/capturas tarea 2/>): un PR con un check en rojo y corregido, los checks obligatorios de `main`, los paquetes en GHCR y la variable del repositorio.

## Desarrollo sin Docker (opcional)

Con un MongoDB local corriendo, crea `api/.env` con las variables obligatorias (ver `.env.example`) y:

```bash
cd api && npm install && npm run dev      # http://localhost:3000
cd web && npm install && npm run dev      # http://localhost:5173
```

Para el frontend en `:5173`, pon `CORS_ORIGIN=http://localhost:5173` en la API.
