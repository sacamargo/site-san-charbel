/**
 * Notificación y reenvío de formularios de peticiones a un correo Gmail.
 *
 * Soporta tres mecanismos complementarios:
 *   1. Envío automático servidor-a-servidor mediante Webhook de Google Apps Script
 *      (`gmail_webhook_url` en `site_settings` o `GMAIL_WEBHOOK_URL` en `.env`)
 *      o API de Resend (`RESEND_API_KEY`).
 *   2. Enlace directo a Gmail Web Compose (`https://mail.google.com/mail/?view=cm...`)
 *      prellenado con destinatario, asunto y cuerpo completo.
 *   3. Enlace `mailto:` estándar para cualquier cliente de correo.
 */

export interface ServiceRequestPayload {
  id?: string;
  servicio_slug: string;
  servicio_nombre: string;
  tipo_peticion: string;
  nombre_solicitante: string;
  email: string;
  telefono: string;
  fecha_preferida?: string | null;
  mensaje: string;
  created_at?: string;
}

export function formatRequestEmailSubject(req: ServiceRequestPayload): string {
  return `[Parroquia San Chárbel] Nueva solicitud: ${req.servicio_nombre} — ${req.nombre_solicitante}`;
}

export function formatRequestEmailBody(req: ServiceRequestPayload): string {
  const lines = [
    'PARROQUIA SAN CHÁRBEL — SOLICITUD DESDE LA PÁGINA WEB',
    '======================================================',
    '',
    `Servicio / Sacramento: ${req.servicio_nombre}`,
    `Tipo de petición:      ${req.tipo_peticion}`,
    `Solicitante:           ${req.nombre_solicitante}`,
    `Teléfono / WhatsApp:   ${req.telefono}`,
    `Correo electrónico:    ${req.email}`,
    `Fecha preferida:       ${req.fecha_preferida || 'No especificada'}`,
    `Fecha de registro:     ${req.created_at ? new Date(req.created_at).toLocaleString('es-CO') : new Date().toLocaleString('es-CO')}`,
    '',
    'Mensaje / Detalle de la petición:',
    '---------------------------------',
    req.mensaje,
    '',
    '---------------------------------',
    'Gestionado desde el Dashboard de la Parroquia San Chárbel.',
  ];
  return lines.join('\n');
}

/**
 * Construye una URL que abre directamente Gmail en el navegador con el correo
 * listo para enviar al Gmail de la parroquia (o para responder al solicitante).
 */
export function buildGmailComposeUrl(
  toEmail: string,
  req: ServiceRequestPayload,
  mode: 'forward_to_parish' | 'reply_to_requester' = 'forward_to_parish',
): string {
  const to = mode === 'forward_to_parish' ? toEmail : req.email;
  const su =
    mode === 'forward_to_parish'
      ? formatRequestEmailSubject(req)
      : `Respuesta de la Parroquia San Chárbel — ${req.servicio_nombre}`;
  const body =
    mode === 'forward_to_parish'
      ? formatRequestEmailBody(req)
      : [
          `Estimado(a) ${req.nombre_solicitante}:`,
          '',
          `Recibimos en la Parroquia San Chárbel tu solicitud sobre "${req.servicio_nombre}".`,
          '',
          'Con gusto te orientamos:',
          '',
          '',
          'Fraternalmente,',
          'Despacho Parroquial — Parroquia San Chárbel',
          'Villa Carolina, Barranquilla',
        ].join('\n');

  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to,
    su,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildMailtoUrl(toEmail: string, req: ServiceRequestPayload): string {
  const params = new URLSearchParams({
    subject: formatRequestEmailSubject(req),
    body: formatRequestEmailBody(req),
  });
  return `mailto:${encodeURIComponent(toEmail)}?${params.toString().replace(/\+/g, '%20')}`;
}

/** Lee variables de servidor en tiempo de ejecución (PM2 `--env-file`) o de build. */
function serverEnv(name: string): string {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  const fromImport = (import.meta.env as Record<string, string | undefined>)[name];
  return (fromProcess ?? fromImport ?? '').trim();
}

const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

/** Correo con forma válida y sin caracteres que permitan inyectar cabeceras. */
export function isSafeEmail(value: string | null | undefined): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value.trim());
}

type SmtpTransport = { sendMail: (msg: Record<string, unknown>) => Promise<unknown> };
let smtpTransport: SmtpTransport | null | undefined;

/**
 * Transporte SMTP configurado por variables de entorno (Gmail con contraseña
 * de aplicación, correo del hosting, etc.). `null` si no está configurado.
 */
async function getSmtpTransport(): Promise<SmtpTransport | null> {
  if (smtpTransport !== undefined) return smtpTransport;
  const host = serverEnv('SMTP_HOST');
  const user = serverEnv('SMTP_USER');
  const pass = serverEnv('SMTP_PASS');
  if (!host || !user || !pass) {
    smtpTransport = null;
    return null;
  }
  const port = Number(serverEnv('SMTP_PORT') || 465);
  const { createTransport } = await import('nodemailer');
  smtpTransport = createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    disableFileAccess: true,
    disableUrlAccess: true,
  }) as unknown as SmtpTransport;
  return smtpTransport;
}

function smtpFrom(): string {
  const from = serverEnv('SMTP_FROM') || serverEnv('SMTP_USER');
  return `Parroquia San Chárbel <${from}>`;
}

/** Canales automáticos de correo disponibles en este servidor. */
export function emailChannelStatus() {
  return {
    smtp: Boolean(serverEnv('SMTP_HOST') && serverEnv('SMTP_USER') && serverEnv('SMTP_PASS')),
    resend: Boolean(serverEnv('RESEND_API_KEY') && serverEnv('RESEND_FROM')),
    webhookEnv: Boolean(serverEnv('GMAIL_WEBHOOK_URL')),
  };
}

/**
 * Acuse de recibo al feligrés: confirma que la parroquia recibió su solicitud
 * (la fecha y disponibilidad se confirman después). Solo por SMTP.
 */
export async function sendRequestConfirmation(
  req: ServiceRequestPayload,
  parishEmail: string,
): Promise<boolean> {
  if (!isSafeEmail(req.email)) return false;
  const transport = await getSmtpTransport();
  if (!transport) return false;
  try {
    await transport.sendMail({
      from: smtpFrom(),
      to: req.email.trim(),
      replyTo: isSafeEmail(parishEmail) ? parishEmail : undefined,
      subject: `Recibimos tu solicitud — ${req.servicio_nombre}`,
      text: [
        `Hola ${req.nombre_solicitante}:`,
        '',
        `La Parroquia San Chárbel recibió tu solicitud sobre "${req.servicio_nombre}".`,
        'El despacho parroquial la revisará y se comunicará contigo para confirmar fecha y disponibilidad.',
        '',
        'Este correo solo confirma la recepción; todavía no es una reserva confirmada.',
        '',
        'Parroquia San Chárbel — Villa Carolina, Barranquilla',
      ].join('\n'),
    });
    return true;
  } catch (err) {
    console.error('[gmail-notify] Error enviando acuse de recibo:', (err as Error)?.message);
    return false;
  }
}

/**
 * Intenta enviar automáticamente la solicitud al correo configurado en el
 * panel (`/admin/contacto`). Orden: SMTP → webhook (Apps Script) → Resend.
 * Nunca lanza excepción para no bloquear el guardado en base de datos.
 */
export async function sendRequestToGmail(
  req: ServiceRequestPayload,
  options: {
    targetGmail?: string | null;
    webhookUrl?: string | null;
  } = {},
): Promise<{ sent: boolean; channel: 'smtp' | 'webhook' | 'resend' | 'none' }> {
  const toEmail = isSafeEmail(options.targetGmail)
    ? options.targetGmail.trim()
    : serverEnv('SMTP_FROM') || serverEnv('SMTP_USER') || 'info@parroquiasancharbel.org';
  const replyTo = isSafeEmail(req.email) ? req.email.trim() : undefined;

  const webhookUrl =
    options.webhookUrl?.trim() ||
    serverEnv('GMAIL_WEBHOOK_URL') ||
    '';

  // 0. SMTP propio (recomendado)
  const transport = await getSmtpTransport();
  if (transport) {
    try {
      await transport.sendMail({
        from: smtpFrom(),
        to: toEmail,
        replyTo,
        subject: formatRequestEmailSubject(req),
        text: formatRequestEmailBody(req),
      });
      return { sent: true, channel: 'smtp' };
    } catch (err) {
      console.error('[gmail-notify] Error en SMTP:', (err as Error)?.message);
    }
  }

  const subject = formatRequestEmailSubject(req);
  const text = formatRequestEmailBody(req);

  // 1. Webhook de Google Apps Script (Gmail nativo sin costo) o webhook HTTP
  if (webhookUrl && webhookUrl.startsWith('https://')) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: toEmail,
          replyTo,
          subject,
          text,
          request: req,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok) {
        return { sent: true, channel: 'webhook' };
      }
    } catch (err) {
      console.error('[gmail-notify] Error en webhook:', err);
    }
  }

  // 2. Resend API (si RESEND_API_KEY está configurada)
  const resendKey = serverEnv('RESEND_API_KEY');
  const resendFrom = serverEnv('RESEND_FROM');
  if (resendKey && resendFrom) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: `Parroquia San Chárbel <${resendFrom}>`,
          to: [toEmail],
          reply_to: replyTo,
          subject,
          text,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (response.ok) {
        return { sent: true, channel: 'resend' };
      }
    } catch (err) {
      console.error('[gmail-notify] Error en Resend:', err);
    }
  }

  return { sent: false, channel: 'none' };
}
