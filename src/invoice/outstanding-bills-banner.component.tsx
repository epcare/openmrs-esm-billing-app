import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from '@carbon/react';
import { formatDate, navigate, parseDate, useConfig } from '@openmrs/esm-framework';
import { type BillingConfig } from '../config-schema';
import { convertToCurrency } from '../helpers/functions';
import { type MappedBill } from '../types';
import styles from './outstanding-bills-banner.scss';

interface OutstandingBillsBannerProps {
  /** Pending bills other than the one currently open. */
  bills: Array<MappedBill>;
  patientUuid: string;
}

const formatBillDate = (dateCreated: string) => {
  try {
    return formatDate(parseDate(dateCreated), { mode: 'wide' });
  } catch {
    return '--';
  }
};

/**
 * Warns the cashier that the patient has other pending invoices while they are
 * viewing a single one, so money owed from previous bills is not overlooked.
 */
const OutstandingBillsBanner: React.FC<OutstandingBillsBannerProps> = ({ bills, patientUuid }) => {
  const { t } = useTranslation();
  const { defaultCurrency } = useConfig<BillingConfig>();

  if (!bills.length) {
    return null;
  }

  const totalOutstanding = bills.reduce((sum, bill) => sum + (bill.netAmount ?? bill.totalAmount ?? 0), 0);

  return (
    <div className={styles.banner} role="status" aria-live="polite">
      <p className={styles.title}>
        {t(
          'otherPendingInvoicesExist',
          'Heads up: this patient has {{count}} other pending invoice(s). Money is still owed on previous bills.',
          { count: bills.length },
        )}
      </p>
      <ul className={styles.list}>
        {bills.map((bill) => (
          <li key={bill.uuid} className={styles.listItem}>
            <Link
              className={styles.billLink}
              onClick={() =>
                navigate({ to: `${window.getOpenmrsSpaBase()}home/billing/patient/${patientUuid}/${bill.uuid}` })
              }>
              {bill.receiptNumber || `#${bill.id}`}
            </Link>
            <span className={styles.billDate}>{formatBillDate(bill.dateCreated)}</span>
            <span className={styles.billAmount}>
              {convertToCurrency(bill.netAmount ?? bill.totalAmount ?? 0, defaultCurrency)}
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.totalOutstanding}>
        {t('totalOutstandingAmount', 'Total outstanding: {{amount}}', {
          amount: convertToCurrency(totalOutstanding, defaultCurrency),
        })}
      </p>
    </div>
  );
};

export default OutstandingBillsBanner;
