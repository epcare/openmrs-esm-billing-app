import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getDefaultsFromConfigSchema, useConfig } from '@openmrs/esm-framework';
import { configSchema, type BillingConfig } from '../config-schema';
import { type MappedBill } from '../types';
import OutstandingBillsBanner from './outstanding-bills-banner.component';

const mockUseConfig = vi.mocked(useConfig<BillingConfig>);
vi.mock('@openmrs/esm-framework', async () => {
  const actual = await vi.importActual('@openmrs/esm-framework');
  return { ...actual, navigate: vi.fn() };
});

const mockBills: Array<MappedBill> = [
  {
    uuid: 'bill-1',
    receiptNumber: 'REC-001',
    dateCreated: '2024-01-15T10:00:00.000+0000',
    netAmount: 5000,
    status: 'PENDING',
  } as MappedBill,
  {
    uuid: 'bill-2',
    receiptNumber: 'REC-002',
    dateCreated: '2024-01-16T10:00:00.000+0000',
    netAmount: 2500,
    status: 'PENDING',
  } as MappedBill,
];

describe('OutstandingBillsBanner', () => {
  beforeEach(() => {
    mockUseConfig.mockReturnValue({
      ...(getDefaultsFromConfigSchema(configSchema) as BillingConfig),
      defaultCurrency: 'UGX',
    });
  });

  it('renders null when there are no other pending bills', () => {
    const { container } = render(<OutstandingBillsBanner bills={[]} patientUuid="patient-1" />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a count of other pending invoices and each bill', () => {
    render(<OutstandingBillsBanner bills={mockBills} patientUuid="patient-1" />);

    expect(screen.getByText(/2 other pending invoice/i)).toBeInTheDocument();
    expect(screen.getByText('REC-001')).toBeInTheDocument();
    expect(screen.getByText('REC-002')).toBeInTheDocument();
  });

  it('sums the outstanding amounts across bills', () => {
    render(<OutstandingBillsBanner bills={mockBills} patientUuid="patient-1" />);

    expect(screen.getByText(/7,500/i)).toBeInTheDocument();
  });
});
