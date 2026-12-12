import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { InlineLoading, MenuItem, MenuButton } from '@carbon/react';
import { useParams } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { useTranslation } from 'react-i18next';
import {
  ErrorState,
  ExtensionSlot,
  formatDate,
  launchWorkspace2,
  navigate,
  parseDate,
  showModal,
  showSnackbar,
  useConfig,
  usePatient,
} from '@openmrs/esm-framework';
import { convertToCurrency } from '../helpers';
import { useBill, useBills, useFacilityName, useVisitBills, useVisitDetails } from '../billing.resource';
import type { BillingConfig } from '../config-schema';
import { useBillingConfig } from '../shared/use-billing-config';
import { useHasPrivileges } from '../shared/use-has-privileges';
import InvoiceTable from './invoice-table.component';
import Payments from './payments/payments.component';
import PrintReceipt from './printable-invoice/print-receipt.component';
import PrintableInvoice from './printable-invoice/printable-invoice.component';
import PrintablePendingBills from './printable-invoice/printable-pending-bills.component';
import OutstandingBillsBanner from './outstanding-bills-banner.component';
import PrintableVisitInvoice, { visitInvoiceNumber } from './printable-invoice/printable-visit-invoice.component';
import { BillDiscountStatus, BillStatus, RefundStatus } from '../types';
import DiscountsTable from '../discounts/discounts-table.component';
import RefundsTable from '../refunds/refunds-table.component';
import styles from './invoice.scss';

interface InvoiceDetailsProps {
  label: string;
  value: string | number;
}

/** Styles injected into the print iframe that react-to-print builds. */
const printPageStyle = `
  @page {
    /* Remove the browser's default header (title) and footer (url) */
    margin: 0;
  }

  @media print {
    html,
    body {
      display: block !important;
      background-color: #ffffff !important;
      /* Tell browsers to print background colors */
      color-adjust: exact;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
  }
`;

const Invoice: React.FC = () => {
  const { t } = useTranslation();
  const { facility, isLoadingFacility } = useFacilityName();
  const { billUuid, patientUuid } = useParams();
  const { patient, isLoading: isLoadingPatient } = usePatient(patientUuid);
  const { bill, isLoading: isLoadingBill, error, isValidating, mutate } = useBill(billUuid);
  const {
    bills: pendingBills,
    isLoading: isLoadingPendingBills,
    mutate: mutatePendingBills,
  } = useBills(patientUuid, BillStatus.PENDING);
  const otherPendingBills = useMemo(
    () => pendingBills.filter((pending) => pending.uuid !== billUuid),
    [pendingBills, billUuid],
  );
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPrintingPendingBills, setIsPrintingPendingBills] = useState(false);
  const [isPrintingVisitInvoice, setIsPrintingVisitInvoice] = useState(false);
  const componentRef = useRef<HTMLDivElement>(null);
  const pendingBillsComponentRef = useRef<HTMLDivElement>(null);
  const visitInvoiceComponentRef = useRef<HTMLDivElement>(null);
  const { visit } = useVisitDetails(bill?.visitUuid);
  const { bills: visitBills, isLoading: isLoadingVisitBills } = useVisitBills(patientUuid, bill?.visitUuid);
  const onBeforeGetContentResolve = useRef<(() => void) | null>(null);
  const onBeforeGetPendingBillsResolve = useRef<(() => void) | null>(null);
  const onBeforeGetVisitInvoiceResolve = useRef<(() => void) | null>(null);
  const { defaultCurrency } = useConfig<BillingConfig>();
  // Action privileges come from config (invoice.*); empty string = no gate
  // (action shows to everyone, per the schema descriptions). The hook has the
  // super-user fail-open semantics the framework's UserHasAccess lacks.
  const actionPrivileges = useBillingConfig().invoice;
  const canManageItems = useHasPrivileges(
    ...(actionPrivileges?.manageItems?.privilege ? [actionPrivileges.manageItems.privilege] : []),
  );
  const canRequestDiscount = useHasPrivileges(
    ...(actionPrivileges?.requestDiscount?.privilege ? [actionPrivileges.requestDiscount.privilege] : []),
  );
  const canRequestRefund = useHasPrivileges(
    ...(actionPrivileges?.requestRefund?.privilege ? [actionPrivileges.requestRefund.privilege] : []),
  );
  const canDeleteBill = useHasPrivileges(
    ...(actionPrivileges?.deleteBill?.privilege ? [actionPrivileges.deleteBill.privilege] : []),
  );

  const discounts = (bill?.discounts ?? []).filter((d) => !d.voided);
  const billLevelDiscountExists = discounts.some((d) => !d.lineItemUuid);
  const lineItemDiscountExists = discounts.some((d) => !!d.lineItemUuid);
  const billStatusEligible = bill?.status === BillStatus.PENDING || bill?.status === BillStatus.POSTED;
  const showRequestDiscountButton = !!bill && billStatusEligible && !billLevelDiscountExists;
  const hasApprovedDiscount = discounts.some((d) => d.status === BillDiscountStatus.APPROVED);

  const refunds = (bill?.refunds ?? []).filter((r) => !r.voided);
  const billStatusRefundEligible = bill?.status === BillStatus.PAID || bill?.status === BillStatus.PARTIALLY_REFUNDED;
  const activeRefunds = refunds.filter(
    (r) => r.status === RefundStatus.REQUESTED || r.status === RefundStatus.APPROVED,
  );
  const activeBillLevelRefund = activeRefunds.some((r) => !r.lineItemUuid);
  const activeLineRefundUuids = new Set(activeRefunds.flatMap((r) => (r.lineItemUuid ? [r.lineItemUuid] : [])));
  const showRequestRefundButton = !!bill && billStatusRefundEligible && !activeBillLevelRefund;

  const refreshBillData = useCallback(
    () => Promise.all([mutate(), mutatePendingBills()]),
    [mutate, mutatePendingBills],
  );

  const handleRequestRefund = () => {
    if (!bill) return;
    if (bill.netAmount == null) {
      showSnackbar({
        title: t('refundUnavailable', 'Refund unavailable'),
        subtitle: t('refundUnavailableSubtitle', 'Bill amount could not be determined. Please reload and try again.'),
        kind: 'error',
      });
      return;
    }
    const totalAlreadyRefunded = refunds
      .filter((r) => r.status === RefundStatus.APPROVED || r.status === RefundStatus.COMPLETED)
      .reduce((s, r) => s + r.refundAmount, 0);
    const remainingRefundable = bill.netAmount - totalAlreadyRefunded;
    const dispose = showModal('request-refund-modal', {
      bill: {
        uuid: bill.uuid,
        total: bill.totalAmount ?? 0,
        amountAfterDiscount: bill.netAmount,
        receiptNumber: bill.receiptNumber,
        lineItemCount: bill.lineItems?.length ?? 0,
      },
      remainingRefundable: Math.max(0, remainingRefundable),
      onMutate: () => refreshBillData(),
      closeModal: () => dispose(),
    });
  };

  const handleRequestDiscount = () => {
    const dispose = showModal('request-discount-modal', {
      bill: {
        uuid: bill!.uuid,
        total: bill!.totalAmount ?? 0,
        amountDue: Math.max(0, (bill!.netAmount ?? bill!.totalAmount ?? 0) - (bill!.tenderedAmount ?? 0)),
        receiptNumber: bill!.receiptNumber,
        lineItemCount: bill!.lineItems?.length ?? 0,
      },
      onMutate: () => refreshBillData(),
      closeModal: () => dispose(),
    });
  };

  const handleAfterPrint = useCallback(() => {
    onBeforeGetContentResolve.current = null;
    setIsPrinting(false);
  }, []);

  const handleAfterPrintPendingBills = useCallback(() => {
    onBeforeGetPendingBillsResolve.current = null;
    setIsPrintingPendingBills(false);
  }, []);

  const handleOnBeforeGetContent = useCallback(() => {
    return new Promise<void>((resolve) => {
      if (patient && bill) {
        setIsPrinting(true);
        onBeforeGetContentResolve.current = resolve;
      }
    });
  }, [bill, patient]);

  const handleOnBeforeGetPendingBillsContent = useCallback(() => {
    return new Promise<void>((resolve) => {
      if (patient && pendingBills.length) {
        setIsPrintingPendingBills(true);
        onBeforeGetPendingBillsResolve.current = resolve;
      }
    });
  }, [pendingBills, patient]);

  const handleFinalizeBill = () => {
    const dispose = showModal('finalize-bill-confirmation-modal', {
      bill,
      onMutate: refreshBillData,
      closeModal: () => dispose(),
    });
  };

  const handleDeleteBill = () => {
    const dispose = showModal('delete-bill-confirmation-modal', {
      bill,
      onSuccess: () => navigate({ to: window.getOpenmrsSpaBase() + 'home/billing' }),
      closeModal: () => dispose(),
    });
  };

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: `Invoice ${bill?.receiptNumber} - ${patient?.name?.[0]?.given?.join(' ')} ${patient?.name?.[0].family}`,
    pageStyle: printPageStyle,
    onBeforePrint: handleOnBeforeGetContent,
    onAfterPrint: handleAfterPrint,
    preserveAfterPrint: false,
    onPrintError: (_, error) =>
      showSnackbar({
        title: t('errorPrintingInvoice', 'Error printing invoice'),
        kind: 'error',
        subtitle: error.message,
      }),
  });

  const handlePrintPendingBills = useReactToPrint({
    contentRef: pendingBillsComponentRef,
    documentTitle: `Pending invoices - ${patient?.name?.[0]?.given?.join(' ')} ${patient?.name?.[0].family}`,
    pageStyle: printPageStyle,
    onBeforePrint: handleOnBeforeGetPendingBillsContent,
    onAfterPrint: handleAfterPrintPendingBills,
    preserveAfterPrint: false,
    onPrintError: (_, error) =>
      showSnackbar({
        title: t('errorPrintingPendingInvoices', 'Error printing pending invoices'),
        kind: 'error',
        subtitle: error?.message,
      }),
  });

  const visitInvoiceTitle = visitInvoiceNumber(visit) || bill?.receiptNumber;
  const handleOnBeforeGetVisitInvoiceContent = useCallback(() => {
    return new Promise<void>((resolve) => {
      if (patient && visitBills.length) {
        setIsPrintingVisitInvoice(true);
        onBeforeGetVisitInvoiceResolve.current = resolve;
      }
    });
  }, [visitBills, patient]);

  const handleAfterPrintVisitInvoice = useCallback(() => {
    onBeforeGetVisitInvoiceResolve.current = null;
    setIsPrintingVisitInvoice(false);
  }, []);

  const handlePrintVisitInvoice = useReactToPrint({
    contentRef: visitInvoiceComponentRef,
    documentTitle: `Invoice ${visitInvoiceTitle} - ${patient?.name?.[0]?.given?.join(' ')} ${patient?.name?.[0].family}`,
    pageStyle: printPageStyle,
    onBeforePrint: handleOnBeforeGetVisitInvoiceContent,
    onAfterPrint: handleAfterPrintVisitInvoice,
    preserveAfterPrint: false,
    onPrintError: (_, error) =>
      showSnackbar({
        title: t('errorPrintingVisitInvoice', 'Error printing visit invoice'),
        kind: 'error',
        subtitle: error?.message,
      }),
  });

  useEffect(() => {
    if (isPrinting && onBeforeGetContentResolve.current) {
      onBeforeGetContentResolve.current();
    }
  }, [isPrinting]);

  useEffect(() => {
    if (isPrintingPendingBills && onBeforeGetPendingBillsResolve.current) {
      onBeforeGetPendingBillsResolve.current();
    }
  }, [isPrintingPendingBills]);

  useEffect(() => {
    if (isPrintingVisitInvoice && onBeforeGetVisitInvoiceResolve.current) {
      onBeforeGetVisitInvoiceResolve.current();
    }
  }, [isPrintingVisitInvoice]);

  // Do not remove this comment. Adds the translation keys for the invoice details
  /**
   * t('totalAmount', 'Total amount')
   * t('amountTendered', 'Amount tendered')
   * t('invoiceNumber', 'Invoice number')
   * t('dateAndTime', 'Date and time')
   * t('invoiceStatus', 'Invoice status')
   */
  const invoiceDetails: Record<string, string | number | undefined> = {
    [t('dateBillCreated', 'Date bill created')]: bill?.dateCreated
      ? formatDate(parseDate(bill.dateCreated), { mode: 'wide' })
      : '--',
    [t('totalAmount', 'Total amount')]: convertToCurrency(bill?.totalAmount, defaultCurrency),
    ...(hasApprovedDiscount
      ? {
          [t('discount', 'Discount')]:
            `- ${convertToCurrency((bill?.totalAmount ?? 0) - (bill?.netAmount ?? 0), defaultCurrency)}`,
          [t('netAmount', 'Net amount')]: convertToCurrency(bill?.netAmount, defaultCurrency),
        }
      : {}),
    [t('amountTendered', 'Amount tendered')]: convertToCurrency(bill?.tenderedAmount, defaultCurrency),
    [t('amountDue', 'Amount due')]: convertToCurrency(
      bill ? (bill.netAmount ?? 0) - (bill.tenderedAmount ?? 0) : undefined,
      defaultCurrency,
    ),
    [t('invoiceNumber', 'Invoice number')]: bill?.receiptNumber,
    [t('invoiceStatus', 'Invoice status')]: bill?.status,
  };

  if (isLoadingPatient || isLoadingBill || isLoadingFacility) {
    return (
      <div className={styles.invoiceContainer}>
        <InlineLoading
          className={styles.loader}
          description={`${t('loadingBillInfo', 'Loading bill information')}...`}
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.errorContainer}>
        <ErrorState headerTitle={t('invoiceError', 'Invoice error')} error={error} />
      </div>
    );
  }

  const isBusyPrinting = isPrinting || isPrintingPendingBills || isPrintingVisitInvoice;

  return (
    <div className={styles.invoiceContainer}>
      {patient && patientUuid && <ExtensionSlot name="patient-header-slot" state={{ patient, patientUuid }} />}
      {patient && patientUuid && otherPendingBills.length > 0 && (
        <OutstandingBillsBanner bills={otherPendingBills} patientUuid={patientUuid} />
      )}
      <div className={styles.actionsContainer}>
        {isValidating && (
          <span>
            <InlineLoading status="active" />
          </span>
        )}
        <MenuButton label={t('actions', 'Actions')} kind="primary">
          {/* Each action mirrors the backend privilege its endpoint demands
              (see ROLE-DESIGN.md); privileges come from config (invoice.*),
              empty string disables the gate (action shows to everyone). */}
          {bill?.status === BillStatus.PENDING && canManageItems && (
            <MenuItem
              label={t('addItemsToBill', 'Add items to bill')}
              onClick={() =>
                launchWorkspace2('billing-form-workspace', {
                  patientUuid,
                  billUuid: bill.uuid,
                  onMutate: refreshBillData,
                })
              }
            />
          )}
          {showRequestDiscountButton && canRequestDiscount && (
            <MenuItem
              label={t('requestDiscount', 'Request discount')}
              disabled={lineItemDiscountExists}
              onClick={handleRequestDiscount}
            />
          )}
          {showRequestRefundButton && canRequestRefund && (
            <MenuItem
              label={
                activeLineRefundUuids.size > 0
                  ? `${t('requestRefund', 'Request refund')} (${t('refundInProgressShort', 'refund in progress')})`
                  : t('requestRefund', 'Request refund')
              }
              disabled={activeLineRefundUuids.size > 0}
              onClick={handleRequestRefund}
            />
          )}
          {bill?.status === BillStatus.PENDING && canManageItems && (
            <MenuItem label={t('finalizeBill', 'Finalize bill')} onClick={handleFinalizeBill} />
          )}
          {bill?.status === BillStatus.PENDING && canDeleteBill && (
            <MenuItem kind="danger" label={t('deleteBill', 'Delete bill')} onClick={handleDeleteBill} />
          )}
          <MenuItem
            label={t('printBill', 'Print bill')}
            disabled={isBusyPrinting || isLoadingPatient || isLoadingBill || isLoadingFacility}
            onClick={() => handlePrint()}
          />
          {bill?.visitUuid && (
            <MenuItem
              label={t('printInvoice', 'Print invoice')}
              disabled={
                isBusyPrinting || isLoadingVisitBills || isLoadingPatient || isLoadingFacility || !visitBills.length
              }
              onClick={() => handlePrintVisitInvoice()}
            />
          )}
          {pendingBills.length > 1 && (
            <MenuItem
              label={t('printAllPendingBills', 'Print all pending bills')}
              disabled={isBusyPrinting || isLoadingPendingBills || isLoadingPatient || isLoadingFacility}
              onClick={() => handlePrintPendingBills()}
            />
          )}
          {bill && (bill.status === BillStatus.PAID || bill.tenderedAmount > 0) && (
            <PrintReceipt billUuid={bill.uuid} />
          )}
        </MenuButton>
      </div>
      <div className={styles.detailsContainer}>
        <section className={styles.details}>
          {Object.entries(invoiceDetails).map(([key, val]) => (
            <InvoiceDetails key={key} label={key} value={val} />
          ))}
        </section>
      </div>

      <div className={styles.invoiceContent}>
        <InvoiceTable bill={bill} isLoadingBill={isLoadingBill} onMutate={mutate} />
        {bill && <DiscountsTable bill={bill} />}
        {bill && <RefundsTable bill={bill} onMutate={mutate} />}
        <Payments bill={bill} mutate={refreshBillData} onFinalizeBill={handleFinalizeBill} />
      </div>

      {bill && patient && (
        <div className={styles.printContainer}>
          <PrintableInvoice bill={bill} patient={patient} facility={facility} componentRef={componentRef} />
        </div>
      )}

      {patient && pendingBills.length > 1 && (
        <div className={styles.printContainer}>
          <PrintablePendingBills
            bills={pendingBills}
            patient={patient}
            facility={facility}
            componentRef={pendingBillsComponentRef}
          />
        </div>
      )}

      {patient && bill?.visitUuid && visitBills.length > 0 && (
        <div className={styles.printContainer}>
          <PrintableVisitInvoice
            bills={visitBills}
            patient={patient}
            facility={facility}
            visit={visit}
            componentRef={visitInvoiceComponentRef}
          />
        </div>
      )}
    </div>
  );
};

function InvoiceDetails({ label, value }: InvoiceDetailsProps) {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className={styles.label}>{t(label)}</h1>
      <span className={styles.value}>{value}</span>
    </div>
  );
}

export default Invoice;
