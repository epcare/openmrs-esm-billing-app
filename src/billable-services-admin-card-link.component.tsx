import React from 'react';
import { useTranslation } from 'react-i18next';
import { Layer, ClickableTile } from '@carbon/react';
import { ArrowRight } from '@carbon/react/icons';
import { UserHasAccess, useConfig } from '@openmrs/esm-framework';

const BillableServicesCardLink: React.FC = () => {
  const { t } = useTranslation();
  const { billableServicesManagement } = useConfig();
  const header = t('manageBilling', 'Manage billing');

  const tile = (
    <Layer>
      <ClickableTile href={`${window.spaBase}/billable-services`}>
        <div>
          <div className="heading">{header}</div>
          <div className="content">{t('billingAdministration', 'Billing administration')}</div>
        </div>
        <div className="iconWrapper">
          <ArrowRight size={16} />
        </div>
      </ClickableTile>
    </Layer>
  );

  // Mirror the billable-services page gate: hide the tile unless the user holds
  // the configured management privilege, so the tile never advertises a page
  // the user cannot open.
  if (!billableServicesManagement?.privilege) {
    return tile;
  }

  return <UserHasAccess privilege={billableServicesManagement.privilege}>{tile}</UserHasAccess>;
};

export default BillableServicesCardLink;
