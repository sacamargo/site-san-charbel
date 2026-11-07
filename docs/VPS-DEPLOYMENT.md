# Despliegue en VPS

El sitio público se sirve en https://xn--parroquiachrbelbarranquilla-6hc.com
(`parroquiachárbelbarranquilla.com`). El panel está en
https://adminig.xn--parroquiachrbelbarranquilla-6hc.com y Supabase en
https://supa.xn--parroquiachrbelbarranquilla-6hc.com.

## Arquitectura de producción

- Código: `/var/www/site-san-charbel`. Astro SSR y adaptador Node standalone,
  instalado y fijado en `package-lock.json`; ya no necesita instalaciones `--no-save`.
- `npm run build` genera `dist/server/entry.mjs`. Conserva las fuentes de Astro.
- PM2: `site-san-charbel`, usuario `iglesia`, `127.0.0.1:4321`,
  `node --env-file=.env`, arranque por `pm2-iglesia`.
- Nginx termina TLS y envía el sitio y `adminig` al mismo proceso Node.
  `www` redirige al principal. `supa` conserva su proxy a `127.0.0.1:8001`.
- Supabase self-hosted en `/opt/supabase`. El entorno hospedado de desarrollo
  descrito en SETUP.md es independiente de esta base de producción.

## Configuración

`.env` es privado y no debe versionarse. `SUPABASE_URL` y `SUPABASE_KEY`
usan la URL de `supa` y la misma clave anónima que sus variantes `PUBLIC_`.
Ninguna clave `service_role` se expone en el navegador.
`ADMIN_LOGIN_EMAIL` (solo servidor) asocia el alias de acceso `admin` con
la cuenta Supabase del propietario; también se admite el correo de esa cuenta.

Configurar `ADMIN_SUBDOMAIN_HOST`, `PUBLIC_ADMIN_SUBDOMAIN_URL`,
`PUBLIC_SITE_URL` y `PUBLIC_ADMIN_SUBDOMAIN_ONLY=true` según `.env.example`.
Astro confía únicamente en los dos hosts HTTPS definidos en `security.allowedDomains`.
Nginx sobrescribe las cabeceras de host, protocolo e IP del proxy.

## Base de datos y acceso administrativo

Se aplicaron, con respaldo previo, las migraciones `20260822160000`,
`20260822160100` y `20261107030000`. Las tablas públicas tienen RLS y Storage
cuenta con seis buckets. Las solicitudes se pueden crear públicamente, pero
solo los administradores pueden leerlas o gestionarlas.

**Cada cuenta de Auth tiene permisos administrativos completos.** Mantener
`DISABLE_SIGNUP=true` en `/opt/supabase/.env`. `ENABLE_EMAIL_SIGNUP=true`
habilita el proveedor de acceso por email; el registro público continúa cerrado
por `DISABLE_SIGNUP`. Crear cuentas solo con la API administrativa o Studio.

Producción no acepta el acceso maestro de demostración ni sesiones locales
HMAC. Tampoco guarda cambios o archivos en memoria cuando falla Supabase:
el panel comunica el error y el formulario solo confirma después de guardar.
Las cookies de sesión son HttpOnly y Secure.

Las credenciales iniciales están fuera del repositorio en un archivo privado del
usuario operador. No incorporarlas a esta documentación ni al historial Git.

## Actualizar

1. Respaldar `.env`, `dist/`, Nginx y la base con `pg_dump -Fc`. Guardar bajo
   `~/backups/<fecha>/` con permisos privados.
2. Revisar `git status`, integrar los cambios remotos en una rama de trabajo y
   revisar cualquier migración nueva antes de aplicarla. No repetir el seed:
   puede sobrescribir los datos de contacto.
3. Ejecutar `npm ci --ignore-scripts`, `npm run build`,
   `npm audit --omit=dev --audit-level=high` y `git diff --check`.
4. `pm2 restart ecosystem.config.cjs --update-env`.
5. Si cambió Nginx: `sudo nginx -t && sudo systemctl reload nginx`.
6. Comprobar HTTPS, acceso y cierre de sesión, edición persistente, formularios,
   archivos y acceso anónimo restringido. Actualizar la bitácora privada.

`astro.config.node.mjs` queda como compatibilidad local; el comando normal de
compilación ya produce el servidor Node. `ecosystem.config.cjs` sigue siendo
configuración local del VPS.

## Revertir este despliegue

Respaldo inicial: `~/backups/2026-11-07-deploy/`. Restaurar `dist/` y `.env`,
reiniciar PM2, restaurar `nginx.conf` y `proxy-common.conf`, validar y recargar
Nginx. No restaurar la base completa sin revisar si ya existen nuevas solicitudes
reales; el respaldo anterior a las migraciones no las contiene.

## Integraciones pendientes

Google Calendar no tiene ID ni API key; la agenda admite eventos del panel.
No hay SMTP real ni webhook/Resend configurados: las peticiones se guardan y
pueden gestionarse desde el panel, pero el correo automático y la recuperación
por correo necesitan configurar el proveedor. El host SMTP actual es un ejemplo.
Los datos parroquiales heredados del repositorio necesitan validación del dueño;
no se han inventado datos nuevos de contacto ni horarios.
