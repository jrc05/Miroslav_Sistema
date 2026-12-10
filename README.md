# Miroslav Sistema

Aplicación web local para el consultorio de fisioterapia. La arquitectura y el flujo de desarrollo están en la carpeta [docs](docs/).

## CON-000 · Base de desarrollo

Requisitos de desarrollo en Windows: Git, Docker Desktop con Compose y, para las siguientes entregas, Node.js 26 LTS con npm. pgAdmin sirve como cliente opcional.

1. En la raíz del repositorio, ejecutar `copy .env.example .env` desde CMD.
2. Abrir `.env` y asignar una contraseña local larga a `POSTGRES_PASSWORD`.
3. Ejecutar `docker compose config --quiet`.
4. Ejecutar `docker compose up -d` y luego `docker compose ps`.
5. Conectar pgAdmin a `127.0.0.1:5433` con la base `miroslav_dev`, el usuario `miroslav_dev` y la contraseña del archivo local.
6. En Query Tool ejecutar `SELECT current_database(), version();`. La base debe ser `miroslav_dev`.

Para comprobar persistencia con datos ficticios, crear una tabla de prueba y una fila en pgAdmin. Ejecutar `docker compose down` y `docker compose up -d`. Tras reconectar, comprobar que la fila sigue ahí y borrar solo la tabla de prueba. El volumen se conserva al usar `down` sin `-v`.

Este Compose está destinado al equipo de desarrollo. La instalación del consultorio tendrá su propia configuración y una base sin puerto publicado. Mantener archivos clínicos, respaldos y secretos fuera de Git y de carpetas sincronizadas.

## Flujo de cambio

Issue con criterios de aceptación → rama de trabajo → implementación y pruebas → revisión independiente → PR y merge humano. Empezar con datos sintéticos. La primera funcionalidad será el alta del paciente cuando esté listo el acceso local.
