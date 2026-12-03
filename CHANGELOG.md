# Registro de cambios

Todos los cambios del sitio de la Parroquia San Chárbel se registran aquí.
Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/);
las versiones siguen [SemVer](https://semver.org/lang/es/).

Regla: todo cambio pasa primero por GitHub (rama → PR hacia `development`) y
solo después se despliega en el VPS desde el remoto. Cada entrada se refleja
también en el manual vivo de la plataforma.

## [Sin publicar]

### Añadido
- Panel `/admin/servicios`: botón «Editar» en cada servicio registrado con un
  formulario precargado (nombre, icono, categoría, descripción corta,
  introducción, pasos y modalidad de atención). Los campos vacíos se precargan
  con el texto por defecto que muestra el sitio público. El slug no cambia, así
  que `/servicios/<slug>` sigue funcionando tras renombrar.

## [0.2.0] — 2026-11-28

### Seguridad
- Eliminado el botón «Autocompletar credenciales y entrar» del login y la
  contraseña de demostración que rellenaba en el navegador.
- El login ya no registra cuentas en Supabase Auth (`signUp`) con la
  credencial maestra: toda cuenta de Auth es administradora, así que solo se
  crean desde Studio o la API administrativa.
- (VPS, 2026-11-07) Producción usa exclusivamente Supabase Auth: el acceso
  maestro y las sesiones HMAC solo existen en desarrollo y requieren
  `ADMIN_SESSION_SECRET` explícito; sin valores por defecto en el código.
- (VPS) Cookies de sesión `HttpOnly`; la caché de lecturas REST se separa por
  identidad para no mezclar resultados de RLS entre usuarios.
- (VPS) Migración `20261107030000_production_request_guard.sql`: el público solo
  puede crear solicitudes válidas sin metadatos administrativos; se revoca
  `TRUNCATE` a los roles del navegador.
- Dependencias auditadas: `npm audit --omit=dev` sin vulnerabilidades
  (override de `path-to-regexp` para `@vercel/routing-utils`).

### Añadido
- Envío de formularios a un correo externo por **SMTP** (Gmail con contraseña
  de aplicación u otro proveedor) al correo definido en el panel
  (`/admin/contacto` o `/admin/solicitudes`). Orden: SMTP → Webhook de Apps
  Script → Resend.
- Acuse de recibo automático al solicitante («recibimos tu solicitud») cuando
  hay SMTP configurado.
- Indicador en `/admin/solicitudes` que muestra si el envío automático está
  activo.
- (VPS) Despliegue en VPS con adaptador Node standalone, dominios de la
  parroquia, canonical/Open Graph y `docs/VPS-DEPLOYMENT.md`.
- (VPS) Alias de acceso `admin` asociado a la cuenta definida en
  `ADMIN_LOGIN_EMAIL` (solo servidor).

### Cambiado
- El adaptador se elige al compilar: Vercel cuando `VERCEL=1`; Node standalone
  en el VPS y en local. Ambos despliegues siguen funcionando.
- En producción sin Supabase el sitio público sirve los datos versionados en
  solo lectura y rechaza escrituras, en lugar de responder 500.
- El formulario solo confirma el envío después de guardar en la base.
- Resend requiere un remitente verificado (`RESEND_FROM`); se quitó el
  remitente fijo de un dominio ajeno.
- `.env.example` vuelve a valores vacíos para desarrollo local, con los de
  producción documentados como comentario.
- Dependencias: astro 7.4.13, @astrojs/node 11.1.14, @astrojs/vercel 11.0.22,
  @supabase/supabase-js 2.119.2, @supabase/ssr 0.12.7, tailwindcss 4.3.5,
  nodemailer 10.6.1.

## [0.1.0] — 2026-11-06

### Añadido
- Dashboard administrativo con 11 módulos, subdominio admin, formularios con
  reenvío a Gmail y secciones comunitarias (PR #12).
- Landing, agenda con Google Calendar, página de San Chárbel y sistema de
  diseño (PR #1–#8).
