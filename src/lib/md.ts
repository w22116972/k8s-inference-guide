// Minimal inline Markdown for data strings: `code`, **bold** and [text](href).
// Internal hrefs (no scheme) are prefixed with the base path.
import { u } from './url';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function md(s: string): string {
  return esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => {
      const href = /^https?:/.test(h) ? h : u(h);
      const ext = /^https?:/.test(h) ? ' rel="noopener"' : '';
      return `<a href="${href}"${ext}>${t}</a>`;
    });
}
