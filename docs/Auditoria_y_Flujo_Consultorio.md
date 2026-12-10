# Auditoría técnica y flujo de desarrollo asistido por IA

Base revisada: Arquitectura_Consultorio.md, versión 1.2. El alcance inicial es un consultorio, un fisioterapeuta y una laptop. La arquitectura on-premise con Docker Compose, PostgreSQL y archivos privados es adecuada como punto de partida.

## Hallazgos y criterios verificables

| Prioridad | Hallazgo | Decisión propuesta y prueba de aceptación |
|---|---|---|
| Alta | PostgreSQL y adjuntos usan almacenamientos separados. | Coordinar el respaldo con una breve pausa de escrituras clínicas durante la captura inicial. Verificar el conjunto cifrado antes de rotar. Simular interrupción durante escritura y recuperar un expediente con foto y PDF en otro equipo. |
| Alta | La copia del escritorio depende de la laptop hasta que se traslada. | Mostrar el destino verificado y la fecha de la última copia correcta. Probar disco desconectado, falta de espacio y reintento. Probar diaria, semanal y retención de hoy más tres días anteriores, conservando la última válida hasta verificar su sucesora. |
| Alta | Dos reservas simultáneas podrían superar una comprobación previa en la API. | Aplicar restricción de exclusión por profesional e intervalo en PostgreSQL. Probar dos solicitudes concurrentes, citas contiguas y liberación por cancelación. Validar lunes a viernes, 08:00–12:00 y 13:00–17:00 en America/Guatemala. |
| Alta | Falta cerrar la matriz de permisos del rol Usuario. | Adoptar inicialmente recepción y agenda con permisos mínimos, y titular con acceso clínico y administrativo. Probar lectura y descarga directa sin permiso, y omitir campos clínicos en respuestas destinadas a recepción. |
| Alta | Falta especificar el comportamiento de fallos de carga y edición concurrente. | Definir 15 MB como 15 000 000 bytes por archivo para la primera versión, sujeto a confirmación. Verificar formato real PDF, JPEG o PNG y propiedad del expediente. Si una carga falla, conservar la revisión anterior. Probar el límite, el reintento y dos pestañas editando la misma revisión. |
| Media | Los informes necesitan un contrato exacto para el corte semanal y el importe. | Usar semanas de lunes a domingo en hora de Guatemala. Usar importe decimal de la atención por fecha efectiva y una atención por cita. Probar Q0.00, reprogramación, inasistencia y doble envío. |

Se puede iniciar desarrollo con datos ficticios. La prueba de restauración y la validación de permisos deben quedar resueltas antes del piloto con pacientes reales.

## Herramientas y responsabilidades

- ChatGPT Work para requisitos, documentación y decisiones de diseño. Codex local como ejecutor principal sobre el repositorio, con Sol 6.2 para implementación diaria y Astra 6.2 para revisiones complejas.
- OpenCode como alternativa de ejecución si interesa elegir proveedores y configurar agentes y permisos por rol. Compararlo con Codex sobre la misma tarea, desde el mismo commit y en ramas independientes.
- MCP conecta al agente con herramientas autorizadas. Empezar con documentación de solo lectura. Agregar GitHub con permisos limitados cuando facilite consultar issues o revisar PR. Usar Playwright para pruebas del navegador en el entorno de prueba.
- El implementador puede editar su rama y ejecutar pruebas. El revisor trabaja en otra sesión y entrega hallazgos sobre el diff. QA reproduce criterios con datos sintéticos. La persona responsable revisa el PR y decide la integración. Las funciones de revisor y QA pueden alternarse en una segunda sesión durante las primeras entregas.
- Separar el repositorio y la base de desarrollo de la instalación clínica. Los agentes, MCP, repositorio, CI y demos reciben únicamente datos sintéticos. Mantener secretos, respaldos, expedientes y archivos reales fuera de ese entorno. Conceder acceso por herramienta y tarea.

## Entregas

| Etapa | Resultado comprobable |
|---|---|
| 0. Repositorio y entorno | README, AGENTS.md, arquitectura versionada, Docker Compose, configuración de ejemplo y base de prueba reproducible. GitHub Actions ejecuta lint, tipos, pruebas y compilación. |
| 1. Pacientes y acceso | Sesión local, permisos iniciales, alta con CUI y teléfono, búsqueda y expediente editable. |
| 2. Agenda e informes básicos | Reservar, reprogramar, registrar resultado, cerrar atención y consultar agenda semanal, importes y rendimiento. |
| 3. Evaluaciones y documentos | Guardado manual con revisiones, foto y PDF privados. |
| 4. Continuidad y administración | Importar, exportar, cifrar, rotar y restaurar copias. Ensayo de recuperación en otra máquina. |
| 5. Piloto local | Instalar en la laptop, probar el acceso de un clic después de reiniciar y trabajar sin internet. |

Cada tarea tiene issue con objetivo, alcance y criterios. Se desarrolla en una rama, se ejecutan las comprobaciones, se abre un PR y otra sesión revisa el diff. En tareas paralelas con archivos compartidos, secuenciar los cambios o asignar ramas y áreas separadas. Las pruebas de CI y la revisión humana preceden al merge. Activar protección de main si el plan del repositorio lo permite.

## Primer issue propuesto

**CON-001 · Alta de paciente**

Con el entorno base y la autenticación operativos, un usuario autorizado puede crear y consultar un paciente con nombre, CUI de 13 dígitos y teléfono obligatorio. PostgreSQL conserva el CUI como texto y garantiza su unicidad. Probar alta válida, rechazo de campos faltantes, CUI duplicado incluidas solicitudes concurrentes y denegación para una sesión sin permiso. Datos sintéticos en todas las pruebas.

Para comparar agentes, registrar tiempo hasta PR revisable, pruebas superadas, correcciones humanas y consumo observado. Usar el resultado para decidir si conviene mantener un segundo ejecutor.

## Arranque del proyecto · Etapa 0

El repositorio Git ya fue creado por el responsable del proyecto. La carpeta del entorno de trabajo actual no contiene un checkout. Al identificar la URL o la ruta de la copia local se inspeccionará el estado existente antes de crear ramas o archivos.

### CON-000 · Base reproducible de desarrollo

1. Verificar Git, Node.js 26 LTS con npm y Docker Desktop con Compose en la máquina de desarrollo. Usar pgAdmin como cliente de administración. PostgreSQL nativo sirve para practicar y comprobar la conexión actual. El PostgreSQL de Compose será la referencia del proyecto para desarrollo y pruebas.
2. Desde PowerShell, dentro del clon, comprobar `git status -sb`, `node --version`, `npm --version`, `docker version` y `docker compose version`. Docker debe mostrar cliente y servidor. En pgAdmin, ejecutar `SELECT current_database(), version();` en el servidor recién instalado.
3. Incorporar README, AGENTS.md, arquitectura, configuración de ejemplo y exclusión de secretos, respaldos y documentos clínicos. Fijar una versión principal de PostgreSQL en Compose que coincida con la prevista para la instalación del consultorio. Usar datos de prueba sintéticos.
4. Crear un Compose de desarrollo reproducible con volumen persistente. Si el PostgreSQL nativo usa el 5432 y se requiere conectar el pgAdmin de Windows al contenedor, publicar solo en 127.0.0.1:5433. Los servicios de Compose se conectan internamente al puerto 5432. En la instalación clínica se mantiene PostgreSQL sin puerto publicado.
5. Verificar desde un clon limpio que se puede arrancar la base, conectarse, ejecutar la primera migración cuando exista y reiniciar sin perder datos. Registrar los comandos y sus resultados en el PR. Incorporar CI básico conforme existan los scripts de compilación, tipos y pruebas.

### Ciclo por cambio

El responsable prepara el issue y sus criterios. El implementador abre una rama, lee AGENTS.md y devuelve un diff con evidencia. El revisor trabaja en otra sesión con el issue y el diff. Reproduce las pruebas que correspondan, describe los hallazgos y distingue resultados ejecutados de resultados pendientes. El responsable integra el PR tras comprobar los resultados. Durante el arranque se propone Codex como ejecutor habitual y OpenCode como comparación puntual. MCP se incorpora cuando una tarea requiera acceso a documentación, GitHub o un navegador de prueba.

La auditoría es de diseño. Todos los controles de restauración, concurrencia, permisos y adjuntos quedan pendientes de verificación en una aplicación operativa. Los controles y criterios se convierten en casos de prueba de sus respectivos issues.

## Referencias

- [ChatGPT Work y Codex](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex)
- [Agentes de OpenCode](https://opencode.ai/docs/agents/)
- [Permisos de OpenCode](https://opencode.ai/docs/permissions/)
- [MCP en OpenCode](https://opencode.ai/docs/mcp-servers)
- [Restricciones sobre rangos en PostgreSQL](https://www.postgresql.org/docs/current/rangetypes.html)
- [Protección de ramas en GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
