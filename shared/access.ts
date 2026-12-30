/** HR portal access and roster naming rules shared by the app and the Worker. */
export function hasHrAccess(person: {
  portal: string;
  hrAccess?: boolean | null;
  hrAccessUntil?: string | null;
}): boolean {
  if (person.portal === 'HR') return true;
  if (!person.hrAccess) return false;
  return !person.hrAccessUntil || new Date(person.hrAccessUntil).getTime() > Date.now();
}

/** Only these roles may hand out HR portal access. */
export const canGrantHrAccess = (role: string): boolean => role === 'SUPER_ADMIN' || role === 'HR_ADMIN';

export const cleanRosterName = (name?: string | null): string | null => name?.trim().slice(0, 60) || null;

export const rosterLabel = (roster: { version: number; name?: string | null }): string =>
  roster.name ? `${roster.name} V${roster.version}` : `V${roster.version}`;
