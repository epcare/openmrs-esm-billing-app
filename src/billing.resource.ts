import useSWR, { type KeyedMutator } from 'swr';
import dayjs from 'dayjs';
import sortBy from 'lodash-es/sortBy';
import {
  openmrsFetch,
  restBaseUrl,
  useSession,
  useVisit,
  type SessionLocation,
  useOpenmrsFetchAll,
  useOpenmrsPagination,
} from '@openmrs/esm-framework';
import { apiBasePath, omrsDateFormat } from './constants';
import {
  type MappedBill,
  type PatientInvoice,
  type BillableItem,
  type PaymentRequestPayload,
  type CreateBillPayload,
  type UpdateBillPayload,
  BillStatus,
  type PatientPaymentStatus,
  type FacilityDetail,
  type StockItem,
} from './types';

const parsePatientDisplay = (display: string | undefined): { identifier: string; name: string } => {
  if (!display) {
    return { identifier: '', name: '' };
  }

  const separator = ' - ';
  const index = display.indexOf(separator);

  if (index === -1) {
    return { identifier: '', name: display.trim() };
  }

  return {
    identifier: display.substring(0, index).trim(),
    name: display.substring(index + separator.length).trim(),
  };
};

export const mapBillProperties = (bill: PatientInvoice): MappedBill => {
  const activeLineItems = bill?.lineItems?.filter((item) => !item.voided) ?? [];
  const activePayments = bill?.payments?.filter((payment) => !payment.voided) ?? [];
  const { identifier, name } = parsePatientDisplay(bill?.patient?.display);

  return {
    ...bill,
    patientName: name,
    identifier: identifier,
    patientUuid: bill?.patient?.uuid,
    visitUuid: bill?.visit?.uuid,
    cashPointUuid: bill?.cashPoint?.uuid,
    cashPointName: bill?.cashPoint?.name,
    cashPointLocation: bill?.cashPoint?.location?.display,
    status: bill.status as BillStatus,
    lineItems: activeLineItems,
    billingService: activeLineItems.map((lineItem) => lineItem?.item || lineItem?.billableService || '--').join('  '),
    totalAmount: bill.total,
    netAmount: bill.amountAfterDiscount,
    payments: activePayments,
    tenderedAmount: activePayments.map((item) => item.amountTendered ?? 0).reduce((prev, curr) => prev + curr, 0),
  };
};

export const usePaginatedBills = (
  pageSize: number,
  status?: string,
  patientName?: string,
  startDate?: Date | null,
  endDate?: Date | null,
) => {
  const customRepresentation =
    '(id,uuid,dateCreated,status,receiptNumber,patient:(uuid,display),lineItems:(uuid,item,billableService,voided))';

  // BillResource supports search but not an unfiltered collection GET. q=all
  // selects the resource's search operation without narrowing the results.
  let url = `${apiBasePath}bill?q=all&v=custom:${customRepresentation}&pageSize=${pageSize}`;

  if (status) {
    url += `&status=${status}`;
  }

  if (patientName) {
    url += `&patientName=${encodeURIComponent(patientName)}`;
  }

  if (startDate) {
    url += `&startDate=${encodeURIComponent(dayjs(startDate).startOf('day').format(omrsDateFormat))}`;
  }

  if (endDate) {
    url += `&endDate=${encodeURIComponent(dayjs(endDate).endOf('day').format(omrsDateFormat))}`;
  }

  // The backend rejects an inverted range with a 400, so skip the request (null URL disables fetching)
  const isRangeValid = !startDate || !endDate || startDate <= endDate;
  const { data, error, isLoading, isValidating, mutate, currentPage, totalCount, goTo } =
    useOpenmrsPagination<PatientInvoice>(isRangeValid ? url : null, pageSize);

  // Backend already sorts by ID descending (newest first), so no need to sort on frontend
  const mappedResults = data?.map((bill) => mapBillProperties(bill)) ?? [];

  return {
    bills: mappedResults,
    error,
    isLoading,
    isValidating,
    mutate,
    currentPage,
    totalCount,
    goTo,
  };
};

export const useBills = (
  patientUuid?: string,
  billStatus?: string,
  visitUuid?: string,
  startDate?: Date | null,
  endDate?: Date | null,
) => {
  // Ensure requests without patient/status/visit filters use BillResource.doSearch()
  // instead of the unsupported BillResource.getAll() operation.
  let url = `${apiBasePath}bill?q=all&v=full`;

  if (patientUuid) {
    url += `&patientUuid=${patientUuid}`;
  }

  if (billStatus) {
    url += `&status=${billStatus}`;
  }

  if (visitUuid) {
    url += `&visitUuid=${visitUuid}`;
  }

  if (startDate) {
    url += `&startDate=${encodeURIComponent(dayjs(startDate).startOf('day').format(omrsDateFormat))}`;
  }

  if (endDate) {
    url += `&endDate=${encodeURIComponent(dayjs(endDate).endOf('day').format(omrsDateFormat))}`;
  }

  const isRangeValid = !startDate || !endDate || startDate <= endDate;
  const { data, error, isLoading, isValidating, mutate } = useOpenmrsFetchAll<PatientInvoice>(
    isRangeValid ? url : null,
  );

  const sortedBills = sortBy(data ?? [], ['dateCreated']).reverse();
  const mappedResults = sortedBills?.map((bill) => mapBillProperties(bill));

  return {
    bills: mappedResults,
    error,
    isLoading,
    isValidating,
    mutate,
  };
};

export function useBill(
  billUuid: string,
  mapProperties: false,
): {
  bill: PatientInvoice | null;
  error: any;
  isLoading: boolean;
  isValidating: boolean;
  mutate: KeyedMutator<{ data: PatientInvoice }>;
};

export function useBill(
  billUuid: string,
  mapProperties?: true,
): {
  bill: MappedBill | null;
  error: any;
  isLoading: boolean;
  isValidating: boolean;
  mutate: KeyedMutator<{ data: PatientInvoice }>;
};

export function useBill(billUuid: string, mapProperties = true) {
  const url = `${apiBasePath}bill/${billUuid}`;
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: PatientInvoice }>(
    billUuid ? url : null,
    openmrsFetch,
  );

  let bill: MappedBill | PatientInvoice | null = null;
  if (data?.data) {
    bill = mapProperties ? mapBillProperties(data.data) : data.data;
  }

  return { bill, error, isLoading, isValidating, mutate };
}

export const processBillPayment = (payload: PaymentRequestPayload, billUuid: string) => {
  const url = `${apiBasePath}bill/${billUuid}/payment`;

  return openmrsFetch(url, {
    method: 'POST',
    body: payload,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

export function useDefaultFacility(): { data: FacilityDetail | SessionLocation | null; isLoading: boolean } {
  const url = `${restBaseUrl}/kenyaemr/default-facility`;
  const { authenticated, sessionLocation } = useSession();

  const { data, isLoading } = useSWR<{ data: FacilityDetail }>(authenticated ? url : null, openmrsFetch);

  // Fall back to the session location while the facility loads or if the endpoint returns no data
  const facility = data?.data ?? sessionLocation;

  return { data: facility, isLoading: isLoading };
}

export const usePatientPaymentInfo = (patientUuid: string) => {
  const { currentVisit } = useVisit(patientUuid);
  const attributes = currentVisit?.attributes ?? [];
  const paymentInformation = attributes
    .map((attribute) => ({
      name: attribute.attributeType.name,
      value: attribute.value,
    }))
    .filter(({ name }) => name === 'Insurance scheme' || name === 'Policy Number');

  return paymentInformation;
};

export function useFetchChargeItems(searchValue: string) {
  const apiUrl = `${restBaseUrl}/stockmanagement/stockitem?v=default&limit=10&q=${encodeURIComponent(searchValue)}`;

  const { data, isLoading, error, mutate } = useSWR<{ data: { results: Array<StockItem> } }, Error>(
    searchValue ? apiUrl : null,
    openmrsFetch,
  );

  return {
    searchResults: data?.data?.results ?? [],
    error,
    isLoading,
    retry: mutate,
  };
}

export function useBillableServices() {
  const url = `${apiBasePath}billableService?v=custom:(uuid,name,shortName,serviceStatus,serviceType:(display),servicePrices:(uuid,name,price,paymentMode))`;
  return useOpenmrsFetchAll<BillableItem>(url);
}

/**
 * Returns the patient's first pending bill that belongs to the given visit — the "billing episode"
 * bill that new items should be appended to. The fetch is disabled (null key) when no visit is
 * supplied, so it costs nothing in deployments that don't use visit-based episodes.
 */
export const usePendingVisitBill = (
  patientUuid: string,
  visitUuid?: string,
): { episodeBill: MappedBill | null; error: any; isLoading: boolean; mutate: KeyedMutator<unknown> } => {
  const url =
    visitUuid && patientUuid
      ? `${apiBasePath}bill?patientUuid=${patientUuid}&status=PENDING&visitUuid=${visitUuid}&v=full`
      : null;
  const { data, error, isLoading, mutate } = useOpenmrsFetchAll<PatientInvoice>(url);

  const bills = data ?? [];
  const episodeBill = bills.length ? mapBillProperties(sortBy(bills, ['dateCreated']).reverse()[0]) : null;

  return { episodeBill, error, isLoading, mutate };
};

/** The subset of a visit needed to identify and number a visit-level invoice. */
export interface VisitDetails {
  uuid: string;
  visitId: number;
  startDatetime?: string;
  stopDatetime?: string;
  display?: string;
  visitType?: { display?: string };
}

/**
 * Fetches the visit record needed to number a visit-level invoice (INV-<visitId>).
 * Null key when no visit is supplied.
 */
export const useVisitDetails = (visitUuid?: string): { visit: VisitDetails | null; error: any; isLoading: boolean } => {
  const url = visitUuid
    ? `${restBaseUrl}/visit/${visitUuid}?v=custom:(uuid,visitId,startDatetime,stopDatetime,display,visitType:(display))`
    : null;
  const { data, error, isLoading } = useSWR<{ data: VisitDetails }>(url, openmrsFetch);

  return { visit: data?.data ?? null, error, isLoading };
};

/**
 * All bills belonging to a visit, newest first — the document source for a visit-level invoice.
 * Null key when no visit is supplied.
 */
export const useVisitBills = (
  patientUuid: string,
  visitUuid?: string,
): { bills: Array<MappedBill>; error: any; isLoading: boolean; mutate: KeyedMutator<unknown> } => {
  const url =
    visitUuid && patientUuid ? `${apiBasePath}bill?patientUuid=${patientUuid}&visitUuid=${visitUuid}&v=full` : null;
  const { data, error, isLoading, mutate } = useOpenmrsFetchAll<PatientInvoice>(url);

  const bills = (data ?? []).map((bill) => mapBillProperties(bill));

  return { bills, error, isLoading, mutate };
};

export const processBillItems = (payload: CreateBillPayload) => {
  const url = `${apiBasePath}bill`;
  return openmrsFetch(url, {
    method: 'POST',
    body: payload,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

export const updateBillItems = (payload: UpdateBillPayload) => {
  const url = `${apiBasePath}bill/${payload.uuid}`;
  return openmrsFetch(url, {
    method: 'POST',
    body: payload,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

export function useFacilityName() {
  const apiURL = `${restBaseUrl}/systemsetting?q=ugandaemr.healthCenterName&v=full`;

  const { data, error, isLoading } = useSWR<{ data: { results: Array<{ value: string }> } }>(apiURL, openmrsFetch, {});

  return {
    facility: data?.data?.results?.[0]?.value ?? '',
    isLoadingFacility: isLoading,
    isError: error,
  };
}

export const finalizeBill = (billUuid: string) => {
  const url = `${apiBasePath}bill/${billUuid}`;
  return openmrsFetch(url, {
    method: 'POST',
    body: { status: BillStatus.POSTED },
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

export const deleteBillItem = (itemUuid: string, voidReason: string) => {
  const url = `${apiBasePath}billLineItem/${itemUuid}?reason=${encodeURIComponent(voidReason)}`;

  return openmrsFetch(url, {
    method: 'DELETE',
  });
};

export const deleteBill = (billUuid: string, reason: string) => {
  const url = `${apiBasePath}bill/${billUuid}?reason=${encodeURIComponent(reason)}`;

  return openmrsFetch(url, {
    method: 'DELETE',
  });
};

export const patientPaymentStatusCacheKey = (patientUuid: string) =>
  `${apiBasePath}patientPaymentStatus/${patientUuid}`;

export const usePatientPaymentStatus = (patientUuid: string) => {
  const url = patientPaymentStatusCacheKey(patientUuid);
  const { data, error, isLoading, isValidating, mutate } = useSWR<{ data: PatientPaymentStatus }>(
    patientUuid ? url : null,
    openmrsFetch,
  );
  return {
    paymentStatus: data?.data,
    error,
    isLoading,
    isValidating,
    mutate,
  };
};
