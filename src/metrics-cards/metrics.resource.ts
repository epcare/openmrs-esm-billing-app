import { useMemo } from 'react';
import dayjs from 'dayjs';
import { useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { apiBasePath, omrsDateFormat } from '../constants';
import { mapBillProperties } from '../billing.resource';
import { BillStatus, type MappedBill, type PatientInvoice } from '../types';

/**
 * A custom hook for calculating bill metrics.
 *
 * This hook takes in an array of bills and calculates the total amount for different
 * bill statuses (cumulative, pending, paid) using provided helper functions.
 *
 * @param {Array<MappedBill>} bills - An array of mapped bills. Each bill object should have a `status` and `totalAmount` property.
 *
 * @returns {{
 *   cumulativeBills: number,
 *   pendingBills: number,
 *   paidBills: number
 * }}
 */
export const useBillMetrics = (bills: Array<MappedBill>) => {
  const { paidTotal, pendingTotal, cumulativeTotal } = calculateBillTotals(bills);
  return {
    cumulativeBills: cumulativeTotal,
    pendingBills: pendingTotal,
    paidBills: paidTotal,
  };
};

const calculateBillTotals = (bills: Array<MappedBill>) => {
  let paidTotal = 0;
  let pendingTotal = 0;
  let cumulativeTotal = 0;

  bills.forEach((bill) => {
    if (bill?.status === BillStatus.PAID) {
      paidTotal += bill?.totalAmount ?? 0;
    } else if (bill?.status === BillStatus.PENDING) {
      pendingTotal += bill?.totalAmount ?? 0;
    }
    cumulativeTotal += bill?.totalAmount ?? 0; // Add to cumulative total regardless of status
  });

  return { paidTotal, pendingTotal, cumulativeTotal };
};

export default calculateBillTotals;

/**
 * Fetches only the bills inside the given date range from the server and computes the
 * dashboard metrics from them. The date filtering happens server-side via the billing
 * module's `startDate`/`endDate` query params (requires billing >= 2.5.0), so the
 * complete bill history is never downloaded.
 *
 * @param startDate - inclusive start of the range (the server filters by day boundaries)
 * @param endDate - inclusive end of the range
 */
export const useBillMetricsForRange = (startDate: Date, endDate: Date) => {
  const url =
    `${apiBasePath}bill?startDate=${encodeURIComponent(dayjs(startDate).startOf('day').format(omrsDateFormat))}` +
    `&endDate=${encodeURIComponent(dayjs(endDate).endOf('day').format(omrsDateFormat))}` +
    `&v=custom:(uuid,status,total,amountAfterDiscount,dateCreated,patient:(uuid,display))`;

  const { data, error, isLoading, isValidating, mutate } = useOpenmrsFetchAll<PatientInvoice>(url);

  const bills = useMemo(() => (data ?? []).map((bill) => mapBillProperties(bill)), [data]);
  const metrics = useMemo(() => calculateBillTotals(bills), [bills]);

  return {
    cumulativeBills: metrics.cumulativeTotal,
    pendingBills: metrics.pendingTotal,
    paidBills: metrics.paidTotal,
    error,
    isLoading,
    isValidating,
    mutate,
  };
};
