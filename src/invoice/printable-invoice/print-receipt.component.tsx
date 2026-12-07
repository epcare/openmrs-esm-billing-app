import React, { useState } from 'react';
import { MenuItem } from '@carbon/react';
import { useTranslation } from 'react-i18next';
import { apiBasePath } from '../../constants';

interface PrintReceiptProps {
  billUuid: string;
}

/**
 * Renders as an item of the invoice page's Actions menu: redirects the browser to the
 * backend-generated PDF receipt for this bill.
 */
const PrintReceipt: React.FC<PrintReceiptProps> = ({ billUuid }) => {
  const { t } = useTranslation();
  const [isRedirecting, setIsRedirecting] = useState(false);
  const baseUrl = new URL(window.location.href);

  const handlePrintReceiptClick = () => {
    setIsRedirecting(true);
    setTimeout(() => {
      const pdfUrl = `${baseUrl.origin}/openmrs${apiBasePath}receipt?billUuid=${billUuid}`;
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.download = `receipt_${billUuid}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsRedirecting(false);
    }, 1000);
  };

  return (
    <MenuItem
      label={isRedirecting ? t('redirecting', 'Redirecting...') : t('printReceipt', 'Print receipt')}
      disabled={isRedirecting}
      onClick={handlePrintReceiptClick}
    />
  );
};

export default PrintReceipt;
