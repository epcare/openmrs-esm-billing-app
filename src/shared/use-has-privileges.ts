import { useSession } from '@openmrs/esm-framework';

interface SessionRole {
  display?: string;
  name?: string;
}

/**
 * True when the current session holds every named privilege.
 *
 * Fails open (i.e. gates show, backend still enforces) when the session
 * cannot prove otherwise:
 * - the session payload carries no privilege list (e.g. a mocked session in
 *   tests, or a deployment whose session endpoint omits privileges);
 * - the privilege list is empty — OpenMRS super users (System Developer /
 *   equivalent) bypass every backend @Authorized check while often having an
 *   empty explicit grant list, so an empty list must not be read as "can do
 *   nothing";
 * - the user holds a super-user role, whose payload list may be partial for
 *   the same reason.
 *
 * Frontend gates are cosmetic (ROLE-DESIGN.md); the backend @Authorized map
 * remains the real wall either way.
 */
export function useHasPrivileges(...required: Array<string>): boolean {
  const session = useSession();
  const held = session?.user?.privileges as Array<string | { display?: string; name?: string }> | undefined;
  if (!held || held.length === 0) {
    return true;
  }

  const isSuperUser = ((session?.user?.roles as Array<string | SessionRole>) ?? []).some((role) => {
    const name = typeof role === 'string' ? role : role.display ?? role.name ?? '';
    return /system developer|super.?user/i.test(name);
  });
  if (isSuperUser) {
    return true;
  }

  const names = new Set(held.map((p) => (typeof p === 'string' ? p : p.display ?? p.name ?? '')));
  return required.every((r) => names.has(r));
}
