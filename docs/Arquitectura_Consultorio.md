# Arquitectura del sistema de gestión del consultorio de fisioterapia

**Versión 1.2 · Diseño previo a la implementación · 9 de diciembre de 2026**

## 1. Decisión de arquitectura

Aplicación web local para un consultorio con un fisioterapeuta. La laptop aloja la interfaz, el servidor, la base de datos y los documentos. Un acceso directo abre el sistema en el navegador. La autenticación y todas las funciones principales operan sin internet. La agenda usa la zona America/Guatemala y los importes se registran en quetzales.

Se propone un monolito modular. Un solo servicio de aplicación comparte transacciones entre agenda y expediente, con módulos internos que se pueden probar por separado. Las tres entradas principales son Agenda, Pacientes e Informes. Administración reúne las operaciones reservadas al titular.

## 2. Componentes y despliegue físico

~~~mermaid
flowchart TD
    subgraph Laptop["Laptop del consultorio"]
        UI["Navegador · React y TypeScript"]
        API["Aplicación local · Express y TypeScript"]
        DB[("PostgreSQL")]
        Archivos["Volumen privado de fotos y PDF"]
        Respaldo["Proceso local de respaldo"]
        UI -->|Sesión local| API
        API -->|Sequelize y migraciones| DB
        API --> Archivos
        DB --> Respaldo
        Archivos --> Respaldo
    end
    Respaldo --> Escritorio["Carpeta del escritorio · copia cifrada"]
    Escritorio -.->|Copia manual| Externo["Disco externo"]
    Respaldo -->|Destino directo opcional| Externo
~~~

Docker Compose administra la aplicación y PostgreSQL. El backend sirve la interfaz compilada y la API desde un mismo origen local. Solo se publica la entrada de la aplicación en la interfaz de loopback. La base y los volúmenes quedan privados. Las fuentes, estilos y demás recursos necesarios para trabajar se distribuyen con la aplicación.

El técnico instala los componentes, configura el arranque, crea la cuenta titular y prueba un respaldo. El acceso directo espera a que la aplicación y la base estén listas antes de abrir el navegador. Separar volúmenes persistentes de las imágenes permite actualizar el programa conservando los datos. Antes de migrar el esquema se realiza una copia recuperable.

## 3. Responsabilidades

| Módulo | Responsabilidad y reglas principales |
|---|---|
| Pacientes | Un expediente por paciente. Nombre, CUI/DPI único de 13 dígitos y teléfono principal obligatorios en alta e importación. Foto opcional. Domicilio, datos de contacto y responsable editables con historial. |
| Evaluaciones y documentos, dentro de Pacientes | Varias evaluaciones fechadas por expediente. Se puede comenzar una por un motivo nuevo o editar una previa. Guardado manual, posibilidad de guardar parcialmente y control de versiones para evitar sobrescribir cambios de otra pestaña. |
| Agenda | Reservar, confirmar, reprogramar, cancelar, marcar inasistencia y cerrar la atención. El usuario elige inicio y fin. Cada intervalo debe tener duración positiva y caber en 08:00–12:00 o 13:00–17:00 de lunes a viernes. La base impide citas activas superpuestas para el mismo profesional. |
| Informes | Consultas locales de solo lectura sobre pacientes, citas y atenciones. Usan filtros de período y aplican los mismos criterios en pantalla y en exportaciones. |
| Administración | Cuentas y permisos, días laborables, copias y restauración, importaciones y exportaciones autorizadas, consulta de auditoría. |

## 4. Modelo de datos lógico

| Entidad | Relaciones y decisiones |
|---|---|
| Paciente y cambios de ficha | Identificador interno estable, expediente visible, CUI único y teléfono como texto. Los cambios conservan autor y fecha. |
| Evaluación y revisión | Un paciente tiene muchas evaluaciones. Cada evaluación tiene motivo, fecha y profesional. Cada guardado explícito crea una revisión. Actualizar el domicilio actual conserva el valor histórico asociado a visitas previas. |
| Documento | Pertenece siempre a un paciente. Puede vincularse a una evaluación del mismo expediente. Registra título, fecha del estudio, autor y fecha de carga, tipo, tamaño, clave privada de almacenamiento y huella de integridad. |
| Profesional, disponibilidad y cita | Un profesional tiene franjas de atención y citas. Una cita pertenece a un paciente y un profesional. Fecha y hora inicial y final, tipo, estado e importe previsto opcional. |
| Atención e historial de cita | Una cita admite a lo sumo una atención con fecha efectiva e importe final decimal, incluido Q0.00. Reprogramar conserva la identidad de la cita. Corregir el importe actualiza el total y registra la corrección. |
| Usuario, rol, permiso y sesión | Roles iniciales Administrador y Usuario. La asignación de permisos permite incorporar personal de apoyo. La identidad profesional se distingue de la cuenta que registró la cita. |
| Operaciones administrativas | Auditoría de accesos y cambios, lotes de importación, estado de respaldos y restauraciones. Los registros técnicos omiten contenido clínico, credenciales y CUI completos. |

## 5. Guardado y adjuntos

Al editar, el navegador conserva los cambios de la pantalla hasta pulsar **Guardar**. Si se intenta salir con cambios pendientes, ofrece guardar, descartar o seguir editando. Los archivos PDF, JPG/JPEG y PNG se seleccionan desde la laptop. Se puede ofrecer captura con la cámara cuando el equipo y el navegador la admitan. La interfaz permite revisar o quitar los archivos antes de confirmar.

El servidor valida tipo real, permiso y un máximo de 15 MB por archivo, inclusive. Asigna una clave interna a cada archivo y lo deposita primero en almacenamiento temporal privado. Tras verificar que los archivos estén escritos íntegramente, confirma la revisión clínica y sus referencias en una transacción. Si la operación falla, el expediente no muestra adjuntos incompletos, los archivos huérfanos se limpian y el formulario permite reintentar. Cada descarga vuelve a comprobar el acceso al expediente.

## 6. Criterios de los informes

| Informe | Criterio |
|---|---|
| Agenda semanal | Listado de citas programadas o confirmadas para la semana seleccionada. Cuenta reservas y pacientes únicos por separado. |
| Financiero | Suma del importe final de las citas atendidas por fecha efectiva. Cancelaciones, ausencias y valores previstos quedan fuera de la suma. Registra el valor de los servicios prestados. |
| Rendimiento | Sesiones atendidas, cancelaciones, inasistencias y pacientes nuevos o recurrentes según su primera atención. Si se presenta ocupación, debe indicarse si corresponde a minutos reservados o a minutos efectivamente atendidos. Estos últimos requieren registrar duración real. |

## 7. Acceso y continuidad

El titular tiene rol Administrador. Se propone que Usuario registre datos básicos y gestione agenda. Ver notas clínicas y adjuntos, corregir importes, exportar, importar o restaurar requieren permisos específicos en el backend. Sesiones locales revocables, contraseñas almacenadas con hash adaptativo, bloqueo por inactividad, cifrado del disco y control de acceso del sistema operativo protegen el uso diario. El repositorio Git contiene código, migraciones y ejemplos de configuración. Los secretos y los expedientes quedan en la instalación autorizada.

El apartado **Copias de seguridad** muestra destino, fecha de la última copia correcta, resultado y acción manual. La frecuencia automática predeterminada es diaria. El administrador puede cambiarla a semanal y elegir el día, además de crear copias manuales. El administrador puede elegir una carpeta local del escritorio para copiar luego el archivo cifrado manualmente al disco externo, o grabar la copia cifrada directamente en el disco conectado. El estado identifica el destino realmente verificado. Durante la instalación se confirma que la carpeta del escritorio esté fuera de la sincronización en la nube. La copia captura la base y los archivos referenciados en un mismo punto consistente, incluye versión y manifiesto verificable. Si el equipo estaba apagado o faltaba el medio, se marca pendiente y se reintenta. La clave de recuperación se custodia por separado.

La retención propuesta en el destino administrado conserva el respaldo actual y los respaldos de los tres días calendario anteriores, según la fecha local de Guatemala. La rotación se realiza tras verificar una copia nueva. Si se elige frecuencia semanal o se interrumpen los respaldos, se conserva la última copia válida hasta verificar su sucesora, aunque supere tres días. Las copias trasladadas manualmente al disco externo quedan bajo gestión del titular.

Al restaurar se verifica la integridad y compatibilidad, se indica la fecha que se recuperará, se solicita confirmación y se conserva el estado anterior. Se valida primero en un destino separado y se activa el conjunto recuperado completo. La prueba de recuperación exige abrir un expediente, su fotografía y un PDF en otro equipo.

## 8. Intercambio y crecimiento

Importar fichas básicas desde XLSX, CSV o TXT tabulado con vista previa, validación de CUI y teléfono y revisión de duplicados. Las filas rechazadas muestran la causa. Una confirmación repetida del mismo lote no debe duplicar pacientes. La exportación ofrece listados o informes, con filtros y columnas acordes al permiso. Los archivos exportados contienen los datos seleccionados y el respaldo completo permite recuperar la instalación.

Si más adelante se activa Google Calendar, la agenda local seguirá siendo la fuente oficial. Un proceso enviará cambios pendientes con referencia opaca y horario, vinculando cada cita a un evento estable. Expedientes, teléfonos, documentos e importes permanecerán fuera de esa integración.

Para pasar a otro equipo o a la nube se trasladarán la aplicación, PostgreSQL y el almacenamiento privado de adjuntos. Se restaurará una copia de ensayo y se verificarán permisos, totales, conteos y archivos antes de cambiar el acceso. El alojamiento remoto requerirá HTTPS, gestión de secretos y una política de respaldos en el nuevo entorno.

## 9. Aceptación antes de usar datos reales

1. Abrir el sistema con un clic después de reiniciar y trabajar sin internet.
2. Rechazar un alta sin CUI o teléfono y detectar un CUI repetido al importar.
3. Actualizar un domicilio, agregar una evaluación de rodilla y seguir consultando la evaluación previa de hombro y sus revisiones.
4. Guardar una evaluación con un PDF y una foto, y comprobar que descartar una edición conserva la versión previa.
5. Rechazar un intervalo que cruce el descanso o se traslape. Permitir citas consecutivas.
6. Cerrar una cita por Q150 y marcar otra del mismo paciente como inasistencia. El informe histórico debe mostrar dos citas, un paciente, una atención y Q150 aun si se repite el guardado.
7. Comprobar que un usuario de recepción carece de acceso a un PDF clínico incluso mediante su dirección directa.
8. Verificar que se acepta una cita a las 13:00 y se rechaza una de 11:45 a 13:15.
9. Probar ambos destinos y comprobar que un respaldo fallido no provoca la eliminación de la última copia válida.
10. Recuperar la base y los archivos en otro equipo y comprobar que coinciden con la copia elegida.

**Pendientes de parametrizar con el fisioterapeuta:** alcance final del rol Usuario. Las citas tienen inicio y fin variables. La evaluación puede guardarse parcialmente.
