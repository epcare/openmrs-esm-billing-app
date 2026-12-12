import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState, UserHasAccess } from '@openmrs/esm-framework';
import { useBillingConfig } from './shared/use-billing-config';
import { BillingDashboard } from './billing-dashboard/billing-dashboard.component';
import Invoice from './invoice/invoice.component';

const RootComponent: React.FC = () => {
  const { t } = useTranslation();
  const { billingDashboard } = useBillingConfig();
  const baseName = window.getOpenmrsSpaBase() + 'home/billing';

  const routes = (
    <BrowserRouter basename={baseName}>
      <Routes>
        <Route path="/" element={<BillingDashboard />} />
        <Route path="/patient/:patientUuid/:billUuid" element={<Invoice />} />
      </Routes>
    </BrowserRouter>
  );

  // Page-level gate for /home/billing (dashboard and invoices). Kept in code
  // rather than as a module-level "Display conditions" entry in config, because
  // the framework merges module-level display conditions into every extension
  // the module contributes — which silently dropped billing-checkin-form from
  // the visit page for users without the privilege.
  if (!billingDashboard?.privilege) {
    return routes;
  }

  return (
    <UserHasAccess
      privilege={billingDashboard.privilege}
      fallback={
        <ErrorState
          headerTitle={t('billing', 'Billing')}
          error={{ response: { status: 403, statusText: 'Forbidden' } }}
        />
      }>
      {routes}
    </UserHasAccess>
  );
};

export default RootComponent;
