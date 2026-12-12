import React from 'react';
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { useHasPrivileges } from './use-has-privileges';

const mockUseSession = vi.mocked(useSession);

function probe({ granted }: { granted: boolean }) {
  return granted ? <div data-testid="granted" /> : <div data-testid="denied" />;
}

function ProbeComponent({ privileges }: { privileges: Array<string> }) {
  const granted = useHasPrivileges(...privileges);
  return probe({ granted });
}

describe('useHasPrivileges', () => {
  beforeEach(() => {
    mockUseSession.mockReset();
  });

  it('fails open when the session carries no privilege list', () => {
    mockUseSession.mockReturnValue({ user: { uuid: 'u1' } } as any);

    render(<ProbeComponent privileges={['Complete Bill Refunds']} />);

    expect(screen('granted')).toBeInTheDocument();
  });

  it('fails open when the privilege list is empty (super users have no explicit grants)', () => {
    mockUseSession.mockReturnValue({ user: { uuid: 'u1', privileges: [] } } as any);

    render(<ProbeComponent privileges={['Complete Bill Refunds']} />);

    expect(screen('granted')).toBeInTheDocument();
  });

  it.each(['System Developer', 'Application: Has Super User Privileges'])(
    'fails open for a partial payload when the user holds the %s super-user role',
    (role) => {
      mockUseSession.mockReturnValue({
        user: { uuid: 'u1', privileges: [{ display: 'Some Other Privilege' }], roles: [{ display: role }] },
      } as any);

      render(<ProbeComponent privileges={['Complete Bill Refunds']} />);

      expect(screen('granted')).toBeInTheDocument();
    },
  );

  it('grants when the privilege list contains the required privilege', () => {
    mockUseSession.mockReturnValue({
      user: { uuid: 'u1', privileges: [{ display: 'Complete Bill Refunds' }, { display: 'Other' }] },
    } as any);

    render(<ProbeComponent privileges={['Complete Bill Refunds']} />);

    expect(screen('granted')).toBeInTheDocument();
  });

  it('denies when a normal user lacks the required privilege', () => {
    mockUseSession.mockReturnValue({
      user: {
        uuid: 'u1',
        privileges: [{ display: 'Request Bill Refunds' }],
        roles: [{ display: 'Billing Cashier' }],
      },
    } as any);

    render(<ProbeComponent privileges={['Complete Bill Refunds']} />);

    expect(screen('denied')).toBeInTheDocument();
  });
});

function screen(id: string) {
  return globalThis.document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
}
