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

## Acceso local y permisos

Con Docker levantado, ejecuta desde la carpeta `backend`:

```cmd
npm ci
npm run db:migrate
npm run auth:init
npm test
npm run dev
```

El inicializador crea una sola cuenta administradora y pregunta la contraseña de manera oculta. Para el entorno de desarrollo, elige una clave ficticia de al menos 15 caracteres. Las sesiones vencen después de 30 minutos de inactividad o de ocho horas desde el inicio. Se conserva el hash del identificador de sesión en PostgreSQL. El rol `usuario` queda disponible para rutas que indiquen sus permisos. La creación de cuentas de personal se implementará con la administración de usuarios.

Las pruebas de escritura en `/auth` deben enviar el origen exacto de la aplicación. La instalación de desarrollo usa HTTP en loopback. El despliegue por HTTPS requerirá activar la opción `Secure` de la cookie y mantener el origen configurado de forma explícita.

Abre PowerShell en otra ventana para probar el flujo con la cuenta que acabas de crear:

```powershell
$base = 'http://127.0.0.1:3000'
$usuario = Read-Host 'Usuario'
$clave = Read-Host 'Contraseña' -AsSecureString
$cred = [pscredential]::new($usuario, $clave)
$cuerpo = @{ username = $usuario; password = $cred.GetNetworkCredential().Password } | ConvertTo-Json -Compress
try {
    Invoke-RestMethod "$base/auth/login" -Method Post -Headers @{ Origin = $base } -ContentType 'application/json' -Body $cuerpo -SessionVariable sesion
} finally {
    Remove-Variable cuerpo, cred, clave
}
Invoke-RestMethod "$base/auth/me" -WebSession $sesion
(Invoke-WebRequest "$base/auth/logout" -UseBasicParsing -Method Post -Headers @{ Origin = $base } -WebSession $sesion).StatusCode
curl.exe -i "$base/auth/me"
```

El login y `/auth/me` devuelven el usuario y su rol. El cierre responde con `204`. La consulta sin cookie devuelve `401`. La prueba automatizada también confirma que el rol Usuario recibe `403` en una ruta restringida al administrador y que un origen ajeno se rechaza.
