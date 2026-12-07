import React from 'react';
import classNames from 'classnames';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState, UserHasAccess, useConfig, useLeftNav, useLayoutType, isDesktop } from '@openmrs/esm-framework';
import BillablesConfigurationTabs from './billables-config-tabs/billables-config-tabs.component';
import BillingHeader from '../billing-header/billing-header.component';
import CashPointConfiguration from './cash-point/cash-point-configuration.component';
import PaymentModesConfig from './payment-modes/payment-modes-config.component';
import BillingReports from './bill-report/billing-reports.component';
import BillWaiver from './bill-waiver/bill-waiver.component';
import styles from './billable-services.scss';

const BillableServiceHome: React.FC = () => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { billableServicesManagement } = useConfig();
  const basePath = `${window.spaBase}/billable-services`;

  useLeftNav({ name: 'billable-services-left-panel-slot', basePath });

  const pageContent = (
    <BrowserRouter basename={basePath}>
      <div className={styles.pageWrapper}>
        <main className={classNames(styles.pageContent, { [styles.hasLeftNav]: isDesktop(layout) })}>
          <BillingHeader title={t('billingAdministration', 'Billing administration')} />
          <Routes>
            <Route path="/" element={<BillablesConfigurationTabs />} />
            <Route path="/billable-commodities" element={<BillablesConfigurationTabs />} />
            <Route path="/cash-point-config" element={<CashPointConfiguration />} />
            <Route path="/payment-modes-config" element={<PaymentModesConfig />} />
            <Route path="/bill-report" element={<BillingReports />} />
            <Route path="/waive-bill" element={<BillWaiver />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );

  if (!billableServicesManagement.privilege) {
    return pageContent;
  }

  return (
    <UserHasAccess
      privilege={billableServicesManagement.privilege}
      fallback={
        <ErrorState
          headerTitle={t('billingAdministration', 'Billing administration')}
          error={{ response: { status: 403, statusText: 'Forbidden' } }}
        />
      }>
      {pageContent}
    </UserHasAccess>
  );
};

export default BillableServiceHome;
