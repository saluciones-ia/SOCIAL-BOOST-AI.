# Instalación y despliegue

La app ya está armada en este proyecto. El esquema se aplica solo al arrancar: `migrations/0001_auth.sql` y `migrations/0002_social_boost.sql`.

Para publicar, usa la publicación del propio producto. La base de producción se crea con esas migraciones. No copies llaves al código.

Cuando Meta y TikTok aprueben las apps, las variables de `SEGURIDAD.md` se cargan en el entorno del servidor. Después hay que implementar el callback OAuth y la columna cifrada de tokens en una migración nueva. Hasta ese commit, el producto debe seguir diciendo que la conexión no está lista.

Prueba manual mínima:

1. Entrar y confirmar que aparece un espacio.
2. Registrar una cuenta y ver “Pendiente de OAuth”.
3. Intentar conectar y comprobar que el aviso es de bloqueo, no de éxito.
4. Crear una pieza con fecha e intentar publicarla: queda bloqueada.
5. Crear un prospecto y ver el conteo del panel.
6. En administración, reclamar el rol solo la primera vez y editar un tope.
7. En la barra o en Ajustes, cambiar Oscuro, Claro y Automático, recargar y comprobar que se conserva.
