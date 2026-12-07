import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getDefaultsFromConfigSchema, useConfig } from '@openmrs/esm-framework';
import { configSchema, type BillingConfig } from '../config-schema';
import MetricsCards from './metrics-cards.component';
import { useBillMetricsForRange } from './metrics.resource';

const mockUseConfig = vi.mocked(useConfig<BillingConfig>);
const mockUseBillMetricsForRange = vi.mocked(useBillMetricsForRange);

vi.mock('./metrics.resource', () => ({
  useBillMetricsForRange: vi.fn(),
}));

const renderMetricsCards = () => render(<MetricsCards />);

describe('MetricsCards', () => {
  beforeEach(() => {
    mockUseConfig.mockReturnValue(getDefaultsFromConfigSchema(configSchema));
    mockUseBillMetricsForRange.mockReturnValue({
      cumulativeBills: 0,
      pendingBills: 0,
      paidBills: 0,
      error: null,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    });
  });

  it('renders loading state', () => {
    mockUseBillMetricsForRange.mockReturnValue({
      cumulativeBills: 0,
      pendingBills: 0,
      paidBills: 0,
      error: null,
      isLoading: true,
      isValidating: false,
      mutate: vi.fn(),
    });
    renderMetricsCards();
    expect(screen.getByText(/Loading bill metrics.../i)).toBeInTheDocument();
  });

  it('renders error state', () => {
    mockUseBillMetricsForRange.mockReturnValue({
      cumulativeBills: 0,
      pendingBills: 0,
      paidBills: 0,
      error: new Error('Internal server error'),
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    });
    renderMetricsCards();
    expect(screen.getByText(/error state/i)).toBeInTheDocument();
  });

  it('renders metrics cards', () => {
    mockUseBillMetricsForRange.mockReturnValue({
      cumulativeBills: 1246,
      pendingBills: 66,
      paidBills: 1164,
      error: null,
      isLoading: false,
      isValidating: false,
      mutate: vi.fn(),
    });
    renderMetricsCards();
    expect(screen.getByText(/Cumulative bills/i)).toBeInTheDocument();
    expect(screen.getByText('KES 1,246.00')).toBeInTheDocument();
    expect(screen.getByText(/Pending bills/i)).toBeInTheDocument();
    expect(screen.getByText('KES 66.00')).toBeInTheDocument();
    expect(screen.getByText(/Paid bills/i)).toBeInTheDocument();
    expect(screen.getByText('KES 1,164.00')).toBeInTheDocument();
  });
});
