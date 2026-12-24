# Arquitectura

## Decisión de stack

El encargo pedía Firebase (Auth, Firestore, Hosting, Functions). Esta entrega no lo usa.

Firebase no está disponible en el runtime donde este producto se construye y publica. Inventar un `firebaseConfig`, reglas sueltas o una conexión “exitosa” a Firestore dejaría un demo falso. En su lugar:

| Pedido | Implementación real |
| --- | --- |
| React + TypeScript + Tailwind | Sí |
| Auth de usuarios | Better Auth, Google y X. Nunca contraseñas de redes |
| Datos multiempresa | Postgres, una fila por espacio, cada consulta filtrada por membresía |
| Functions | Funciones de servidor del mismo proyecto |
| Hosting | El despliegue del proyecto |
| IA | API de xAI solo en servidor, con tope por plan |
| Meta y TikTok | Módulo de estado. No hay OAuth ni tokens guardados |

## Límites del proceso

1. El navegador llama funciones de servidor. No habla con la base ni con la IA.
2. Cada función exige sesión y comprueba el rol en `workspace_members`.
3. Un `workspace_id` enviado por el cliente no basta: si no hay membresía, la operación se rechaza.
4. Los planes viven en tabla y el admin de plataforma cambia precios y topes.
5. Publicar, sincronizar y leer insights oficiales devuelven error y no cambian una cuenta a “conectada”.

## Apariencia

El tema no es un mock. Oscuro y claro cambian los mismos tokens (`ink`, `panel`, `accent`, `violet`, `cyan`) en todo el producto: inicio, acceso, panel, menú, gráficas y ajustes. La elección se aplica antes del primer pintado y se conserva por usuario en `localStorage`. No se guarda en Postgres: no hace falta una migración ni un dato sensible.

## Carpetas

```text
src/routes/                 páginas (inicio, acceso, panel)
src/routes/app/             módulos del producto
src/lib/social/server.ts    reglas, límites e integraciones
src/lib/social/context.tsx  espacio activo en el cliente
src/components/             navegación, marca y selector de apariencia
src/lib/theme.ts            preferencia oscuro / claro / automático
src/routes/app/ajustes.tsx  configuración real: tema, cuenta y límites honestos
migrations/0001_auth.sql    identidad
migrations/0002_social_boost.sql
docs/                       este diseño
```

## Roles

`viewer` lee. `editor` crea contenido, prospectos y capturas. `admin` gestiona cuentas e invitaciones. `owner` solicita plan. El admin de plataforma es otra tabla (`platform_admins`) y es el único que edita la definición de planes o asigna un plan. La primera instalación vacía permite un solo reclamo.

## Planes iniciales

| Plan | Precio | Espacios propios | Cuentas | Piezas / mes | IA / mes | Miembros | Prospectos |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Inicial | $149 MXN | 1 | 2 | 30 | 40 | 1 | 50 |
| Pro | $299 MXN | 3 | 8 | 150 | 200 | 5 | 300 |
| Agencia | $599 MXN | 20 | 40 | 800 | 1000 | 25 | 2000 |

Pedir un plan crea una solicitud. No cobra. Asignar un plan es un acto de admin y queda anotado como “sin cobro”.
