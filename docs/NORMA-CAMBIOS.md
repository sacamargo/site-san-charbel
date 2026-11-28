# Norma de cambios y manual vivo

Esta norma es obligatoria para personas y agentes de IA que trabajen en la
plataforma de la Parroquia San Chárbel.

## Manual de uso (documento vivo)

El manual de uso de la plataforma es un documento privado del propietario en
Claude: https://claude.ai/artifact/16xyj1NXtmfdKwKRCcnwTk

Se actualiza **en cada cambio** (código, servidor, accesos o configuración):
registro de cambios, secciones afectadas y pendientes. Contiene las
credenciales de acceso por decisión del propietario, así que nunca se copia
a este repositorio ni se comparte por enlace público.

## Flujo obligatorio

1. Rama `feature/`, `fix/` o `chore/` en `sacamargo/site-san-charbel`.
2. Cambio + `npm run build` + entrada en `CHANGELOG.md` (y versión en
   `package.json` cuando corresponda).
3. Push y Pull Request hacia `development`.
4. Despliegue en el VPS **solo desde GitHub**: respaldo en
   `~/backups/<fecha>-<descripción>/`, `git fetch` + `git merge --ff-only`,
   `npm ci --ignore-scripts`, `npm run build`, `pm2 restart`.
5. Verificación del sitio y del panel.
6. Actualización del manual vivo.

## Reglas fijas

- No cambiar contraseñas de acceso sin autorización explícita del propietario.
- No usar ni modificar Docker / Supabase self-hosted sin autorización.
- No editar código directamente en el servidor.
- No inventar horarios, teléfonos ni datos pastorales.
- No reabrir el registro público de cuentas (`DISABLE_SIGNUP=true`).
