import React, { forwardRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react';
import { UserHasAccess } from '@openmrs/esm-framework';
import { useBillingConfig } from '../shared/use-billing-config';
import BillingHeader from '../billing-header/billing-header.component';
import BillsTable from '../bills-table/bills-table.component';
import MetricsCards from '../metrics-cards/metrics-cards.component';
import DiscountRequests from '../discounts/admin/discount-requests.component';
import RefundRequests from '../refunds/admin/refund-requests.component';
import styles from './billing-dashboard.scss';

interface PrivilegedTabProps {
  privilege: string;
  children: React.ReactNode;
}

// Carbon's TabList passes a ref to each child for keyboard navigation, and UserHasAccess cannot take a ref.
// This wrapper forwards the ref to the Tab inside UserHasAccess. An empty
// privilege means the tab is shown to all users (no gate).
const PrivilegedTab = forwardRef<HTMLButtonElement, PrivilegedTabProps>(({ privilege, children }, ref) => {
  if (!privilege) {
    return <Tab ref={ref}>{children}</Tab>;
  }
  return (
    <UserHasAccess privilege={privilege}>
      <Tab ref={ref}>{children}</Tab>
    </UserHasAccess>
  );
});

export function BillingDashboard() {
  const { t } = useTranslation();
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Tab privileges come from config (dashboardTabs.*); empty string = no gate.
  const config = useBillingConfig();
  const refundRequestsPrivilege = config.dashboardTabs?.refundRequests?.privilege ?? '';
  const discountRequestsPrivilege = config.dashboardTabs?.discountRequests?.privilege ?? '';

  return (
    <>
      <BillingHeader title={t('billing', 'Billing')} />
      {/* Metrics are scoped to the selected day and fetched with server-side date filters (billing >= 2.5.0) */}
      <MetricsCards />
      <Tabs selectedIndex={selectedIndex} onChange={({ selectedIndex }) => setSelectedIndex(selectedIndex)}>
        <TabList aria-label={t('billingTabs', 'Billing tabs')} className={styles.tabList} contained>
          <Tab>{t('bills', 'Bills')}</Tab>
          <PrivilegedTab privilege={refundRequestsPrivilege}>{t('refunds', 'Refunds')}</PrivilegedTab>
          <PrivilegedTab privilege={discountRequestsPrivilege}>{t('discounts', 'Discounts')}</PrivilegedTab>
        </TabList>
        {/* Render the refund and discount lists only when their tab is selected so hidden tabs do not fetch their data */}
        <TabPanels>
          <TabPanel>
            <section className={styles.billsTableContainer}>
              <BillsTable isSelected={selectedIndex === 0} />
            </section>
          </TabPanel>
          <TabPanel>
            {selectedIndex === 1 &&
              (refundRequestsPrivilege ? (
                <UserHasAccess privilege={refundRequestsPrivilege}>
                  <RefundRequests />
                </UserHasAccess>
              ) : (
                <RefundRequests />
              ))}
          </TabPanel>
          <TabPanel>
            {selectedIndex === 2 &&
              (discountRequestsPrivilege ? (
                <UserHasAccess privilege={discountRequestsPrivilege}>
                  <DiscountRequests />
                </UserHasAccess>
              ) : (
                <DiscountRequests />
              ))}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </>
  );
}
