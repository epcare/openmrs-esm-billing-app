import React, { useMemo, useState } from 'react';
import { InlineLoading } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { ErrorState, getCoreTranslation, OpenmrsDatePicker } from '@openmrs/esm-framework';
import { useBillMetricsForRange } from './metrics.resource';
import Card from './card.component';
import styles from './metrics-cards.scss';

export default function MetricsCards() {
  const { t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const { cumulativeBills, pendingBills, paidBills, isLoading, error } = useBillMetricsForRange(
    selectedDate,
    selectedDate,
  );

  const cards = useMemo(
    () => [
      { title: t('cumulativeBills', 'Cumulative bills'), count: cumulativeBills },
      { title: t('pendingBills', 'Pending bills'), count: pendingBills },
      { title: t('paidBills', 'Paid bills'), count: paidBills },
    ],
    [cumulativeBills, pendingBills, paidBills, t],
  );

  if (isLoading) {
    return (
      <section className={styles.container}>
        <InlineLoading
          status="active"
          iconDescription={getCoreTranslation('loading')}
          description={t('loadingBillMetrics', 'Loading bill metrics') + '...'}
        />
      </section>
    );
  }

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <ErrorState headerTitle={t('billMetrics', 'Bill metrics')} error={error} />
      </div>
    );
  }

  return (
    <section className={styles.container}>
      <OpenmrsDatePicker
        id="bill-metrics-date"
        labelText={t('metricsDate', 'Metrics for')}
        value={selectedDate}
        onChange={(date: Date | null) => date && setSelectedDate(date)}
      />
      {cards.map((card) => (
        <Card key={card.title} title={card.title} count={card.count} />
      ))}
    </section>
  );
}
