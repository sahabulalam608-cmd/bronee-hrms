/**
 * BRONNE HRMS — smart reference links.
 *
 * A task reference points at a Google Sheet, a document or any other file.
 * Printing the raw URL in a table cell breaks the row, so the link shows a
 * short, readable label instead — the full address stays in the href and in
 * the hover title.
 */

import { ExternalLink } from 'lucide-react';
import { cn } from '@/lib/cn';

/** A short, human label for a reference URL. */
export function smartLinkLabel(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return 'Open';

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Open';
  }

  const host = parsed.hostname.replace(/^www\./, '');
  if (host === 'docs.google.com') {
    if (parsed.pathname.startsWith('/spreadsheets/')) return 'Task sheet';
    if (parsed.pathname.startsWith('/document/')) return 'Document';
    if (parsed.pathname.startsWith('/drive/')) return 'Drive file';
    return 'Google link';
  }

  const segment = parsed.pathname.split('/').filter(Boolean).pop() ?? '';
  if (!segment) return host;
  const clean = decodeURIComponent(segment)
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!clean) return host;
  return clean.length > 28 ? `${clean.slice(0, 27)}…` : clean;
}

/**
 * A reference link that reads as a label instead of a raw address.
 */
export function SmartLink({
  href,
  label,
  className,
}: {
  href: string;
  label?: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={href}
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-lg bg-surface-sunken px-2 py-0.5 text-[11.5px] font-medium text-brand-700 transition-colors hover:bg-brand-50',
        className,
      )}
    >
      <ExternalLink size={12} className="shrink-0" />
      <span className="truncate">{label ?? smartLinkLabel(href)}</span>
    </a>
  );
}
