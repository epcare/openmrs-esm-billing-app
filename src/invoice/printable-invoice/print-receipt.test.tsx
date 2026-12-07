import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import PrintReceipt from './print-receipt.component';

describe('PrintReceipt', () => {
  const TEST_BILL_UUID = 'a0655e54-126b-4b88-8c7c-579cb4f331f2';
  const originalLocation = window.location;
  let mockLink: HTMLAnchorElement;

  beforeEach(() => {
    Object.defineProperty(window, 'location', {
      value: {
        ...originalLocation,
        href: 'http://localhost:8080/openmrs/spa/home',
        origin: 'http://localhost:8080',
      },
      writable: true,
      configurable: true,
    });

    mockLink = document.createElement('a');
    vi.spyOn(mockLink, 'click').mockImplementation(() => {});

    const originalCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      if (tagName === 'a') {
        mockLink.href = '';
        mockLink.download = '';
        return mockLink;
      }
      return originalCreateElement(tagName);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
      configurable: true,
    });
  });

  it('renders the print receipt menu item', () => {
    render(<PrintReceipt billUuid={TEST_BILL_UUID} />);

    const item = screen.getByRole('menuitem', { name: /print receipt/i });
    expect(item).toBeInTheDocument();
    expect(item).toBeEnabled();
  });

  it('shows the redirecting state and disables the item during download', async () => {
    const user = userEvent.setup();
    render(<PrintReceipt billUuid={TEST_BILL_UUID} />);

    const item = screen.getByRole('menuitem', { name: /print receipt/i });
    await user.click(item);

    expect(screen.getByRole('menuitem', { name: /redirecting/i })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('menuitem', { name: /^print receipt$/i })).not.toBeInTheDocument();
  });

  it('initiates download when the item is clicked', async () => {
    const user = userEvent.setup();
    render(<PrintReceipt billUuid={TEST_BILL_UUID} />);

    await user.click(screen.getByRole('menuitem', { name: /print receipt/i }));

    await waitFor(() => {
      expect(mockLink.click).toHaveBeenCalled();
    });

    expect(mockLink.href).toContain(TEST_BILL_UUID);
    expect(mockLink.href).toContain('receipt');
  });

  it('re-enables the item after download completes', async () => {
    const user = userEvent.setup();
    render(<PrintReceipt billUuid={TEST_BILL_UUID} />);

    await user.click(screen.getByRole('menuitem', { name: /print receipt/i }));

    expect(screen.getByRole('menuitem', { name: /redirecting/i })).toHaveAttribute('aria-disabled', 'true');

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: /print receipt/i })).toBeEnabled();
    });
  });

  it('prevents multiple simultaneous downloads', async () => {
    const user = userEvent.setup();
    render(<PrintReceipt billUuid={TEST_BILL_UUID} />);

    await user.click(screen.getByRole('menuitem', { name: /print receipt/i }));
    const redirecting = screen.getByRole('menuitem', { name: /redirecting/i });
    // clicks on the disabled item while redirecting must not restart the download
    await user.click(redirecting);
    await user.click(redirecting);

    expect(redirecting).toHaveAttribute('aria-disabled', 'true');

    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: /print receipt/i })).toBeEnabled();
    });
    expect(mockLink.click).toHaveBeenCalledTimes(1);
  });

  it('handles empty bill UUID', async () => {
    const user = userEvent.setup();
    render(<PrintReceipt billUuid="" />);

    await user.click(screen.getByRole('menuitem', { name: /print receipt/i }));

    await waitFor(() => {
      expect(mockLink.click).toHaveBeenCalled();
    });
  });
});
