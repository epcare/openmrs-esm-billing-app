import React, { useState } from 'react';
import { ExtensionSlot, UserHasAccess } from '@openmrs/esm-framework';
import { useBills } from '../../billing.resource';
import { useBillingConfig } from '../../shared/use-billing-config';
import PatientBills from './patient-bills.component';
import styles from './bill-waiver.scss';

const BillWaiver: React.FC = () => {
  const [patientUuid, setPatientUuid] = useState<string>('');
  const { bills } = useBills(patientUuid);
  // Page privilege comes from config (waiverPage.privilege); empty = no gate.
  // (Previously this used the dead coreapps.systemAdministration string, which
  // hid the content from every billing role that could reach the page.)
  const privilege = useBillingConfig().waiverPage?.privilege ?? '';

  const filterBills = bills.filter((bill) => bill?.status !== 'PAID' && patientUuid === bill.patientUuid) ?? [];

  const content = (
    <div className={styles.billWaiverContainer}>
      <ExtensionSlot
        name="patient-search-bar-slot"
        state={{
          selectPatientAction: (patientUuid) => setPatientUuid(patientUuid),
          buttonProps: {
            kind: 'primary',
          },
        }}
      />

      <PatientBills patientUuid={patientUuid} bills={filterBills} setPatientUuid={setPatientUuid} />
    </div>
  );

  if (!privilege) {
    return content;
  }

  return <UserHasAccess privilege={privilege}>{content}</UserHasAccess>;
};

export default BillWaiver;
