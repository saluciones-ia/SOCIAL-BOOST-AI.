# Modelo de datos

Todas las tablas de negocio cuelgan de `workspaces.id`. No hay columna de tokens ni de contraseñas de redes.

- `plans` — precio, límites JSON y funciones. Semilla: inicial, pro, agencia.
- `workspaces` — cliente. `owner_user_id` + `plan_id`.
- `workspace_bootstraps` — un alta inicial por usuario, para no duplicar el primer espacio.
- `workspace_members` — `owner | admin | editor | viewer`.
- `workspace_invites` — correo + rol. Se aceptan al entrar con ese email. No se envía correo.
- `platform_admins` — una fila por admin de plataforma.
- `social_accounts` — solo `pending_oauth`. Nunca `connected` en este esquema.
- `posts` — `draft | scheduled | blocked | cancelled`. No hay estado publicado.
- `comments` — origen `manual`. La respuesta guardada no sale a la red.
- `messages` — seguimiento manual, no bandeja oficial.
- `leads` — embudo `nuevo | contacto | propuesta | ganado | perdido`.
- `notifications` — por usuario y espacio.
- `activity_log` — acciones, sin secretos.
- `ai_generations` — prompt y salida, cuentan para el tope mensual.
- `subscriptions` — `solicitud` o `asignado`. No hay estado pagado.
- `metric_snapshots` — solo `source = manual`.
- `plan_changes` — auditoría de edición de planes.

El aislamiento no depende de reglas en el cliente. Cada función de servidor lee `workspace_members` con el id de sesión, no con un id enviado como “usuario actual”.
