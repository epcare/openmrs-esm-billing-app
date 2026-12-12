import React, { useMemo } from 'react';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SideNavLink } from '@carbon/react';
import { navigate, UserHasAccess } from '@openmrs/esm-framework';
import { useBillingConfig } from '../shared/use-billing-config';

export interface BillableServicesLinkConfig {
  name: string;
  title: string;
  path: string;
  icon?: React.ComponentType;
  privilege?: string;
}

function BillableServicesLinkExtension({ config }: { config: BillableServicesLinkConfig }) {
  const { title, path, icon: Icon } = config;
  const { t } = useTranslation();
  const location = useLocation();
  const spaBasePath = `${window.spaBase}/billable-services`;
  // Privilege comes from deployment config (billableServicesLinks.*, keyed by
  // path); the factory-provided privilege is the legacy fallback.
  const linksConfig = useBillingConfig().billableServicesLinks;
  const configuredPrivilege =
    path === ''
      ? linksConfig?.adminLink?.privilege
      : path === 'bill-report'
        ? linksConfig?.reportsLink?.privilege
        : path === 'waive-bill'
          ? linksConfig?.waiverLink?.privilege
          : undefined;
  // An explicit empty string in config disables the gate entirely.
  const privilege = configuredPrivilege !== undefined ? configuredPrivilege : config.privilege;

  const isActive = useMemo(() => {
    const currentPath = location.pathname.replace(spaBasePath, '');
    if (path === '' || path === '/') {
      return currentPath === '' || currentPath === '/';
    }
    return currentPath.startsWith(`/${path}`);
  }, [location.pathname, path, spaBasePath]);

  const handleNavigation = () => {
    navigate({ to: `${spaBasePath}/${path}` });
  };

  const link = (
    <SideNavLink onClick={handleNavigation} renderIcon={Icon} isActive={isActive}>
      {t(title)}
    </SideNavLink>
  );

  if (privilege) {
    return <UserHasAccess privilege={privilege}>{link}</UserHasAccess>;
  }

  return link;
}

export const createBillableServicesLeftPanelLink = (config: BillableServicesLinkConfig) => () => (
  <BrowserRouter>
    <BillableServicesLinkExtension config={config} />
  </BrowserRouter>
);
