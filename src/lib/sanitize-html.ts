import DOMPurify from 'dompurify';

/**
 * Escapes plain text for safe interpolation inside HTML strings (e.g., server-side widgets/emails).
 */
export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Sanitizes dynamic HTML before rendering in client components (contracts, email previews, templates).
 * Uses DOMPurify in the browser and strips scripts/event handlers as a defense-in-depth fallback during SSR.
 */
export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';
  if (typeof window !== 'undefined') {
    return DOMPurify.sanitize(dirty, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
      ADD_ATTR: ['target', 'style', 'class', 'data-field', 'data-placeholder', 'contenteditable'],
    });
  }
  // SSR defense-in-depth strip before client hydration runs DOMPurify
  return dirty
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}
