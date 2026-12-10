# Recuperación del titular

El operador con acceso al equipo y a las credenciales de mantenimiento de PostgreSQL puede recuperar el acceso de una cuenta Administrador activa. El comando pide usuario, contraseña nueva y confirmación. La contraseña se introduce en el asistente con entrada oculta.

Desde la carpeta backend, con PostgreSQL iniciado y las migraciones aplicadas:

~~~powershell
npm run auth:recover
~~~

Escribe el usuario del titular y una contraseña de 15 a 128 caracteres distinta de la vigente. Al confirmar el cambio, el sistema conserva la cuenta y sus datos asociados y revoca sus sesiones. Las demás cuentas conservan sus sesiones. El comando indica el resultado en la terminal.

La verificación de la contraseña y la creación de la sesión son pasos distintos. Para emitir una cookie, el servidor bloquea brevemente la fila de la cuenta y comprueba que las credenciales verificadas sigan siendo las vigentes. El restablecimiento bloquea la misma fila, compara la contraseña propuesta con el hash vigente y, si es distinta, actualiza el hash y elimina las sesiones del titular en una sola transacción. Una contraseña repetida se rechaza y las sesiones continúan activas.

## Criterios para el PR

- Crear dos sesiones del titular y una de un operador diferente con datos sintéticos.
- Registrar una ficha ficticia e identificarla por su UUID.
- Intentar recuperar con la contraseña vigente. Comprobar el rechazo y que ambas sesiones siguen activas.
- Ejecutar la recuperación con una contraseña distinta y comprobar que ambas sesiones anteriores del titular reciben 401.
- Confirmar que la clave anterior recibe 401, la nueva puede iniciar sesión y la ficha anterior se puede consultar.
- Comprobar que el comando rechaza un usuario que carece del rol Administrador y que su sesión sigue activa.
- Ejecutar npm test. La prueba de autenticación comprueba que un inicio rechazado al crear la sesión responde con 401 y carece de Set-Cookie.
