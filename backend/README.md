# Base del backend de Miroslav

Tarea de infraestructura previa a CON-001, el alta de paciente. API local con Express, TypeScript y Sequelize.

Desde la raíz del repositorio, con el archivo `.env` de CON-000 configurado, ejecutar en CMD:

```cmd
docker compose up -d
docker compose ps
cd backend
npm ci
npm run typecheck
npm test
npm run dev
```

En otra ventana de CMD:

```cmd
curl.exe -i http://127.0.0.1:3000/health
curl.exe -i http://127.0.0.1:3000/ready
```

| Ruta | Resultado esperado |
|---|---|
| `/health` | HTTP 200. El proceso HTTP está activo. |
| `/ready` | HTTP 200 cuando PostgreSQL responde. HTTP 503 si no está disponible. |

La API escucha en loopback. Lee las credenciales del `.env` de la raíz y usa el PostgreSQL de desarrollo en `127.0.0.1:5433`. Si el puerto HTTP 3000 ya está ocupado, definir `PORT` en el archivo local. Para ejecutar la versión compilada, usar `npm run build` y luego `npm start`.

La prueba automatizada controla de forma simulada la disponibilidad de la base. Para verificar el PostgreSQL real, repetir `/ready` tras ejecutar `docker compose stop db` desde la raíz y tras ejecutar `docker compose start db` y esperar el estado saludable. El resultado debe pasar de 200 a 503 y volver a 200 sin reiniciar el backend.
