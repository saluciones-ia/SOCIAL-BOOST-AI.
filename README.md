# Social Boost AI

Espacio de trabajo para crecer Instagram y TikTok de forma orgánica, con clientes aislados y planes en MXN.

Esta base corre en React, TypeScript y Tailwind. Los datos viven en Postgres. El acceso es por cuenta de la plataforma (Google o X). No usa Firebase: el despliegue real de este producto es el runtime de servidor que ya trae el proyecto, no un proyecto de Firebase vacío.

## Qué ya hace

- Espacios de trabajo por cliente, con roles y límites de plan.
- Registro de cuentas en estado pendiente. OAuth no se finge.
- Calendario local. Intentar publicar bloquea la pieza si la API no está lista.
- Comentarios, mensajes y métricas manuales, etiquetados como tales.
- Estudio de contenido con IA real, bajo el tope del plan.
- Prospectos, invitaciones, avisos, bitácora y planes editables por un admin de plataforma.
- Dos temas completos: oscuro (grafito, azul noche, violeta y cian) y claro (blanco, azul, acentos violeta y cian). El selector está en la barra y en Ajustes, con Oscuro, Claro y Automático.

## Apariencia

La preferencia vive en el navegador (`sba.appearance`). Con sesión también se guarda para ese usuario (`sba.appearance.user.<id>`). Recargar o cerrar sesión no la borra. Si otra persona entra en el mismo navegador, recupera la suya. Automático sigue `prefers-color-scheme`.

No hay formulario de registro con contraseña. La cuenta se crea al entrar con Google o X. En un entorno con el acceso desactivado, el panel usa la sesión de desarrollo.

## Qué no hace todavía

Publicar en Meta o TikTok, sincronizar comentarios, leer insights oficiales ni cobrar. Esas piezas esperan credenciales de servidor y aprobación de las apps. El detalle está en `docs/INTEGRACIONES.md`.

## Documentos

- `docs/ARQUITECTURA.md`
- `docs/MODELO-DE-DATOS.md`
- `docs/PLAN-DE-DESARROLLO.md`
- `docs/SEGURIDAD.md`
- `docs/INTEGRACIONES.md`
- `docs/INSTALACION.md`
