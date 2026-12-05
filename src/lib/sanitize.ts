const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u200B-\u200D\uFEFF]/g;
const ANGLE_SCRIPT_RE = /<\s*\/?\s*(?:script|iframe|object|embed|svg|foreignobject|style|link|meta|base|form)\b[^>]*>/gi;
const EVENT_HANDLER_RE = /\bon(?:load|error|click|mouse\w+|focus|blur|input|change|submit|key\w+)\s*=/gi;
const DANGEROUS_PROTOCOL_RE = /\b(?:javascript|vbscript)\s*:/gi;

/**
 * Strips ASCII control characters, zero-width spoofing characters, inline script/iframe tags,
 * inline event handlers, and scriptable URI schemes from plain-text form fields while keeping
 * legitimate punctuation, currency symbols, emojis, and Uganda phone/location strings intact.
 */
export function sanitizePlainText(value: unknown, maxLength = 2000): string {
  if (typeof value !== 'string') return '';
  let clean = value
    .replace(CONTROL_CHARS_RE, '')
    .replace(ANGLE_SCRIPT_RE, '')
    .replace(EVENT_HANDLER_RE, '')
    .replace(DANGEROUS_PROTOCOL_RE, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .trim();
  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength).trim();
  }
  return clean;
}

/**
 * Checks whether a string contains unsafe HTML/script injection attempts.
 */
export function containsUnsafeHtmlOrScript(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  return (
    /<\s*(?:script|iframe|object|embed|svg|foreignobject|html|body|meta|link)\b/i.test(value) ||
    /\b(?:javascript|vbscript)\s*:/i.test(value) ||
    /data\s*:\s*text\/html/i.test(value) ||
    /\bon(?:load|error|click|mouseover|focus)\s*=/i.test(value)
  );
}

/**
 * Sanitizes phone / WhatsApp strings to digits, +, spaces, hyphens, and parentheses only.
 */
export function sanitizePhoneInput(value: unknown, maxLength = 32): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[^0-9+\-\s()]/g, '').trim().slice(0, maxLength);
}

/**
 * Validates that an image URL or media reference uses a safe scheme (https, relative asset/upload path,
 * blob URL, or raster image data URI — strictly blocking SVG data URIs, HTML data URIs, javascript:, vbscript:).
 */
export function isSafeMediaUrl(rawUrl: unknown): boolean {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.replace(CONTROL_CHARS_RE, '').trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('data:application/') ||
    lower.startsWith('data:image/svg')
  ) {
    return false;
  }
  if (lower.startsWith('data:')) {
    return /^data:image\/(?:jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(trimmed);
  }
  if (lower.startsWith('blob:')) {
    return true;
  }
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/uploads') ||
    trimmed.startsWith('api/uploads') ||
    trimmed.startsWith('listings/') ||
    trimmed.startsWith('avatars/') ||
    trimmed.startsWith('kyc/') ||
    trimmed.startsWith('/brand-') ||
    trimmed.startsWith('/pwa-')
  ) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeAttributesRecord(
  attrs: Record<string, any> | undefined | null
): Record<string, string | number | boolean> {
  if (!attrs || typeof attrs !== 'object') return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [rawKey, rawVal] of Object.entries(attrs)) {
    const key = sanitizePlainText(rawKey, 64);
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (typeof rawVal === 'string') {
      out[key] = sanitizePlainText(rawVal, 300);
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      out[key] = rawVal;
    } else if (typeof rawVal === 'boolean') {
      out[key] = rawVal;
    }
  }
  return out;
}

export const GMAIL_ONLY_RE = /^[^\s@]+@gmail\.com$/i;
export const GMAIL_ONLY_ERROR = 'Only @gmail.com email addresses are allowed.';

/**
 * Validates that an email address is a valid @gmail.com address (blocks non-Gmail domains and subdomain spoofs).
 */
export function isAllowedGmailEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();
  if (!clean || clean.length > 254) return false;
  return GMAIL_ONLY_RE.test(clean);
}

