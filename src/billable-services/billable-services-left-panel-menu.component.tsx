import React from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { SideNavMenu, SideNavMenuItem } from '@carbon/react';
import { navigate, UserHasAccess } from '@openmrs/esm-framework';
import { useBillingConfig } from '../shared/use-billing-config';

export interface BillableServicesMenuConfig {
  title: string;
  icon?: React.ComponentType;
  privilege?: string;
  items: Array<{
    name: string;
    title: string;
    path: string;
  }>;
}

function BillableServicesMenuExtension({ config }: { config: BillableServicesMenuConfig }) {
  const { title, icon: Icon, items } = config;
  const { t } = useTranslation();
  const location = useLocation();
  const spaBasePath = `${window.spaBase}/billable-services`;
  const currentPath = location.pathname.replace(spaBasePath, '');
  // Privilege comes from deployment config (billableServicesLinks.settingsMenu);
  // the factory-provided privilege is the legacy fallback.
  const linksConfig = useBillingConfig().billableServicesLinks;
  // An explicit empty string in config disables the gate entirely.
  const privilege =
    linksConfig?.settingsMenu?.privilege !== undefined ? linksConfig.settingsMenu.privilege : config.privilege;

  const handleNavigation = (path: string) => {
    navigate({ to: `${spaBasePath}/${path}` });
  };

  const menu = (
    <SideNavMenu defaultExpanded title={t(title)} renderIcon={Icon}>
      {items.map((item) => (
        <SideNavMenuItem
          key={item.name}
          isActive={currentPath.startsWith(`/${item.path}`)}
          onClick={() => handleNavigation(item.path)}>
          {t(item.title)}
        </SideNavMenuItem>
      ))}
    </SideNavMenu>
  );

  if (privilege) {
    return <UserHasAccess privilege={privilege}>{menu}</UserHasAccess>;
  }

  return menu;
}

export const createBillableServicesLeftPanelMenu = (config: BillableServicesMenuConfig) => () => (
  <BrowserRouter>
    <BillableServicesMenuExtension config={config} />
  </BrowserRouter>
);
