import React from 'react';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UserHasAccess, getDefaultsFromConfigSchema, useConfig } from '@openmrs/esm-framework';
import type { BillingConfig } from './config-schema';
import { configSchema } from './config-schema';
import RootComponent from './root.component';

const mockUseConfig = vi.mocked(useConfig<BillingConfig>);

vi.mock('./billing-dashboard/billing-dashboard.component', () => ({
  BillingDashboard: () => <div>Billing dashboard content</div>,
}));

vi.mock('./invoice/invoice.component', () => ({
  default: () => <div>Invoice content</div>,
}));

const mockUserHasAccess = vi.mocked(UserHasAccess);

function grantPrivileges(privileges: Array<string>) {
  mockUserHasAccess.mockImplementation(({ privilege, fallback, children }) =>
    privileges.includes(privilege as string) ? <>{children}</> : <>{fallback}</>,
  );
}

describe('RootComponent', () => {
  beforeEach(() => {
    // The router's basename is /openmrs/spa/home/billing; the URL must start
    // with it or <BrowserRouter> renders nothing.
    window.history.replaceState({}, '', '/openmrs/spa/home/billing');
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('renders the billing dashboard without a privilege check when billingDashboard.privilege is empty', () => {
    mockUseConfig.mockReturnValue(getDefaultsFromConfigSchema(configSchema));

    render(<RootComponent />);

    expect(screen.getByText('Billing dashboard content')).toBeInTheDocument();
    expect(mockUserHasAccess).not.toHaveBeenCalled();
  });

  it('renders the billing pages when the configured privilege is granted', () => {
    mockUseConfig.mockReturnValue({
      ...getDefaultsFromConfigSchema(configSchema),
      billingDashboard: { privilege: 'View Cashier Bills' },
    });
    grantPrivileges(['View Cashier Bills']);

    render(<RootComponent />);

    expect(screen.getByText('Billing dashboard content')).toBeInTheDocument();
  });

  it('renders an access-denied state instead of the billing pages when the privilege is withheld', () => {
    mockUseConfig.mockReturnValue({
      ...getDefaultsFromConfigSchema(configSchema),
      billingDashboard: { privilege: 'View Cashier Bills' },
    });
    grantPrivileges([]);

    render(<RootComponent />);

    // ErrorState is a vi.fn in the esm-framework mock that renders 'Error State'
    expect(screen.getByText('Error State')).toBeInTheDocument();
    expect(screen.queryByText('Billing dashboard content')).not.toBeInTheDocument();
  });
});
