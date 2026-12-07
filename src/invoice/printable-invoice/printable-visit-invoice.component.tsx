import React, { useMemo } from 'react';
import {
  DataTable,
  Table,
  TableContainer,
  TableHead,
  TableRow,
  TableBody,
  TableHeader,
  TableCell,
} from '@carbon/react';
import { isDesktop, useConfig, useLayoutType } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';
import { getGender } from '../../helpers';
import { type MappedBill } from '../../types';
import { type BillingConfig } from '../../config-schema';
import PrintableFooter from './printable-footer.component';
import PrintableInvoiceHeader from './printable-invoice-header.component';
import styles from './printable-invoice.scss';

export interface VisitInvoiceLine {
  /** Stable, unique reference for this line item across the whole visit invoice. */
  ref: string;
  name: string;
  quantity: number;
  price: number;
  total: number;
  billReceiptNumber: string;
}

interface VisitInvoiceSource {
  visitId: number | string;
  startDatetime?: string;
}

interface PrintableVisitInvoiceProps {
  bills: Array<MappedBill>;
  patient: fhir.Patient;
  facility: string;
  visit: VisitInvoiceSource | null;
  componentRef: React.RefObject<HTMLDivElement>;
}

const shortRef = (uuid?: string, fallbackIndex?: number) => {
  const compact = (uuid ?? '').replaceAll('-', '').toUpperCase();
  return compact ? `LI-${compact.slice(0, 8)}` : `LI-${fallbackIndex ?? 0}`;
};

/**
 * Flattens every bill of a visit into unique, individually-referenced invoice lines.
 * Each line keeps a reference derived from its line-item UUID so a line can be traced
 * back to the bill it came from, plus that bill's receipt number.
 */
export const buildVisitInvoiceLines = (bills: Array<MappedBill>): Array<VisitInvoiceLine> =>
  bills.flatMap((bill) =>
    (bill.lineItems ?? []).map((item, index) => ({
      ref: shortRef(item.uuid, index + 1),
      name: item?.billableService || item?.item || '--',
      quantity: item.quantity,
      price: item.price,
      total: item.price * item.quantity,
      billReceiptNumber: bill.receiptNumber || '--',
    })),
  );

export const visitInvoiceNumber = (visit: VisitInvoiceSource | null): string =>
  visit?.visitId != null ? `INV-${visit.visitId}` : '';

const PrintableVisitInvoice: React.FC<PrintableVisitInvoiceProps> = ({
  bills,
  patient,
  facility,
  visit,
  componentRef,
}) => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { defaultCurrency } = useConfig<BillingConfig>();
  const responsiveSize = isDesktop(layout) ? 'sm' : 'lg';

  const lines = useMemo(() => buildVisitInvoiceLines(bills), [bills]);
  const invoiceNumber = visitInvoiceNumber(visit);

  const totalAmount = bills.reduce((total, bill) => total + (bill.totalAmount ?? 0), 0);
  const netAmount = bills.reduce((total, bill) => total + (bill.netAmount ?? 0), 0);
  const tenderedAmount = bills.reduce((total, bill) => total + (bill.tenderedAmount ?? 0), 0);

  const headerData = [
    { header: t('billReceipt', 'Bill #'), key: 'billReceiptNumber' },
    { header: t('itemRef', 'Item ref'), key: 'ref' },
    { header: t('billedItems', 'Billed items'), key: 'name' },
    { header: t('quantity', 'Quantity'), key: 'quantity' },
    { header: t('unitPrice', 'Unit price'), key: 'price' },
    { header: t('total', 'Total'), key: 'total' },
  ];

  const rowData = lines.map((line) => ({
    id: line.ref,
    ref: line.ref,
    name: line.name,
    billReceiptNumber: line.billReceiptNumber,
    quantity: line.quantity,
    price: `${defaultCurrency} ${line.price}`,
    total: `${defaultCurrency} ${line.total}`,
  }));

  const patientDetails = useMemo(() => {
    const address = patient?.address?.[0];
    const addressParts = [address?.line?.join(' '), address?.city, address?.district, address?.state].filter(Boolean);
    return {
      name: `${patient?.name?.[0]?.given?.join(' ')} ${patient?.name?.[0].family}`,
      birthDate: patient?.birthDate,
      gender: getGender(patient?.gender, t),
      address: addressParts.join(', '),
    };
  }, [patient, t]);

  if (!bills.length) {
    return null;
  }

  return (
    <div className={styles.container} ref={componentRef}>
      {/* The header renders combined totals from a synthetic bill so amounts cover the whole visit. */}
      <PrintableInvoiceHeader
        patientDetails={patientDetails}
        facility={facility}
        bill={
          {
            ...bills[0],
            uuid: `visit-${invoiceNumber}`,
            receiptNumber: invoiceNumber,
            dateCreated: visit?.startDatetime ?? bills[0].dateCreated,
            totalAmount,
            netAmount,
            tenderedAmount,
          } as MappedBill
        }
        invoiceNumber={invoiceNumber}
        invoiceDate={visit?.startDatetime}
      />

      <div className={styles.itemsContainer}>
        <div className={styles.tableContainer}>
          <DataTable rows={rowData} headers={headerData} size={responsiveSize} useZebraStyles={false}>
            {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <Table {...getTableProps()} aria-label={t('visitInvoice', 'Visit invoice')}>
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => (
                        <TableHeader {...getHeaderProps({ header })} key={header.key}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>{cell.value}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>

          <div className={styles.balanceContainer}>
            <span className={styles.itemHeading}>{t('totalAmount', 'Total amount')}:</span>{' '}
            <span className={styles.itemLabel}>
              <strong>
                {defaultCurrency} {netAmount || totalAmount}
              </strong>
            </span>
          </div>
          <div className={styles.balanceContainer}>
            <span className={styles.itemHeading}>{t('totalTendered', 'Total tendered')}:</span>{' '}
            <span className={styles.itemLabel}>
              <strong>
                {defaultCurrency} {tenderedAmount}
              </strong>
            </span>
          </div>
          <div className={styles.balanceContainer}>
            <span className={styles.itemHeading}>{t('balance', 'Balance')}:</span>{' '}
            <span className={styles.itemLabel}>
              <strong>
                {defaultCurrency} {(netAmount || totalAmount) - tenderedAmount}
              </strong>
            </span>
          </div>
        </div>
      </div>
      <PrintableFooter />
    </div>
  );
};

export default PrintableVisitInvoice;
