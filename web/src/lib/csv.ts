/**
 * BRONNE HRMS — CSV helpers.
 *
 * The exports carry exactly the rows the page shows, so the file always
 * matches the filter that was active when it was downloaded.
 */

/** Escapes one CSV field. */
function escapeField(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Builds a CSV from a header row and its data rows. */
export function toCsv(
  columns: string[],
  rows: (string | number | null | undefined)[][],
): string {
  const lines = [
    columns.map(escapeField).join(','),
    ...rows.map((row) => row.map(escapeField).join(',')),
  ];
  return lines.join('\n');
}

/** Hands a CSV to the browser as a download. */
export function downloadCsv(filename: string, csv: string): void {
  // The byte order mark keeps Excel happy with the accented names.
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
