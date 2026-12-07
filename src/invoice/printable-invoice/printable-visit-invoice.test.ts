import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useConfig } from '@openmrs/esm-framework';
import type { BillingConfig } from '../../config-schema';
import { BillStatus, type MappedBill } from '../../types';
import PrintableVisitInvoice, { buildVisitInvoiceLines, visitInvoiceNumber } from './printable-visit-invoice.component';

const mockUseConfig = vi.mocked(useConfig<BillingConfig>);

const createBill = (overrides: Partial<MappedBill> = {}): MappedBill =>
  ({
    uuid: 'bill-1',
    id: 1,
    patientUuid: 'patient-1',
    patientName: 'NABAKOZA ANGEL',
    cashPointUuid: 'cash-point-1',
    cashPointName: 'Main',
    cashPointLocation: 'Reception',
    cashier: null,
    receiptNumber: '10836-5',
    status: BillStatus.PENDING,
    identifier: 'patient-identifier',
    dateCreated: '2026-09-16T09:00:00.000Z',
    lineItems: [{ uuid: 'line-aaaa1111', item: 'Consultation', quantity: 1, price: 1000, status: 'PENDING' }],
    billingService: 'Consultation',
    payments: [],
    totalAmount: 1000,
    netAmount: 900,
    tenderedAmount: 100,
    ...overrides,
  }) as MappedBill;

describe('buildVisitInvoiceLines', () => {
  it('gives every line item a unique reference across the visit', () => {
    const bills = [
      createBill(),
      createBill({
        uuid: 'bill-2',
        receiptNumber: '10835-7',
        lineItems: [
          { uuid: 'line-bbbb2222', item: 'Laboratory', quantity: 2, price: 500, status: 'PENDING' },
          { uuid: 'line-cccc3333', item: 'Pharmacy', quantity: 1, price: 250, status: 'PENDING' },
        ],
      }),
    ];

    const lines = buildVisitInvoiceLines(bills);
    expect(lines).toHaveLength(3);
    expect(new Set(lines.map((line) => line.ref)).size).toBe(3);
    expect(lines.map((line) => line.ref)).toEqual(['LI-LINEAAAA', 'LI-LINEBBBB', 'LI-LINECCCC']);
    expect(lines[0].billReceiptNumber).toBe('10836-5');
    expect(lines[1].billReceiptNumber).toBe('10835-7');
  });
});

describe('visitInvoiceNumber', () => {
  it('derives the invoice number from the visit id', () => {
    expect(visitInvoiceNumber({ visitId: 46821 })).toBe('INV-46821');
    expect(visitInvoiceNumber(null)).toBe('');
  });
});

describe('PrintableVisitInvoice', () => {
  beforeEach(() => {
    mockUseConfig.mockReturnValue({
      logo: { src: '', alt: '' },
      country: 'Uganda',
      defaultCurrency: 'UGX',
    } as unknown as BillingConfig);
  });

  it('renders null when the visit has no bills', () => {
    const { container } = render(
      React.createElement(PrintableVisitInvoice, {
        bills: [],
        patient: { name: [{ given: ['Jane'], family: 'Doe' }] } as fhir.Patient,
        facility: 'Kagadi Hospital',
        visit: { visitId: 46821 },
        componentRef: React.createRef<HTMLDivElement>(),
      }),
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders one visit invoice with the visit-derived invoice number and every line item', () => {
    const bills = [
      createBill(),
      createBill({
        uuid: 'bill-2',
        receiptNumber: '10835-7',
        dateCreated: '2026-09-18T09:00:00.000Z',
        lineItems: [{ uuid: 'line-bbbb2222', item: 'Laboratory', quantity: 2, price: 500, status: 'PENDING' }],
      }),
    ];
    const patient = {
      name: [{ given: ['Jane'], family: 'Doe' }],
      gender: 'female',
    } as fhir.Patient;

    render(
      React.createElement(PrintableVisitInvoice, {
        bills,
        patient,
        facility: 'Kagadi Hospital',
        visit: { visitId: 46821, startDatetime: '2026-09-16T08:00:00.000Z' },
        componentRef: React.createRef<HTMLDivElement>(),
      }),
    );

    // invoice number comes from the visit, not any bill's receipt number
    expect(screen.getByText(': INV-46821')).toBeInTheDocument();
    // bills are not listed as references in the header; per-bill traceability is in the table
    expect(screen.queryByText(/Bills included/i)).not.toBeInTheDocument();
    expect(screen.getAllByText('10836-5').length).toBeGreaterThan(0);
    expect(screen.getAllByText('10835-7').length).toBeGreaterThan(0);
    // each line item is uniquely identified
    expect(screen.getByText('LI-LINEAAAA')).toBeInTheDocument();
    expect(screen.getByText('LI-LINEBBBB')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Consultation' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Laboratory' })).toBeInTheDocument();
    // combined totals across the visit's bills: header shows total (1000+1000), body shows
    // net (900+900), tendered (100+100) and balance
    expect(screen.getByText(/^: UGX 2000$/)).toBeInTheDocument(); // header: total across bills
    expect(screen.getByText(/^UGX 1800$/)).toBeInTheDocument(); // net across bills
    expect(screen.getByText(/^UGX 200$/)).toBeInTheDocument(); // tendered across bills
    expect(screen.getByText(/^UGX 1600$/)).toBeInTheDocument(); // balance
  });
});
