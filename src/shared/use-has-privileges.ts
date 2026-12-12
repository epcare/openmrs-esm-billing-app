import { useSession } from '@openmrs/esm-framework';

/**
 * True when the current session holds every named privilege.
 *
 * Fails open when the session payload carries no privilege list (e.g. a
 * mocked session in tests, or a deployment whose session endpoint omits
 * privileges) — in that case buttons render and the backend @Authorized
 * checks remain the real wall, per the role design in ROLE-DESIGN.md
 * (frontend gates are cosmetic; use only to hide actions that would 403).
 */
export function useHasPrivileges(...required: Array<string>): boolean {
  const session = useSession();
  const held = session?.user?.privileges as Array<string | { display?: string; name?: string }> | undefined;
  if (!held) {
    return true;
  }
  const names = new Set(held.map((p) => (typeof p === 'string' ? p : p.display ?? p.name ?? '')));
  return required.every((r) => names.has(r));
}
