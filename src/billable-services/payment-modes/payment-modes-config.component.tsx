import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DataTable,
  InlineLoading,
  Layer,
  OverflowMenu,
  OverflowMenuItem,
  Pagination,
  Search,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tile,
} from '@carbon/react';
import { Add } from '@carbon/react/icons';
import {
  EmptyCard,
  ErrorState,
  getCoreTranslation,
  isDesktop,
  showModal,
  useConfig,
  useLayoutType,
  usePagination,
  type LayoutType,
} from '@openmrs/esm-framework';
import { type BillingConfig } from '../../config-schema';
import { usePaymentModes, type PaymentMode } from '../billable-service.resource';
import styles from '../billable-services.scss';

interface FilterableTableHeaderProps {
  handleSearch: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isValidating: boolean;
  handleAddPaymentMode: () => void;
  responsiveSize: 'sm' | 'md' | 'lg';
  t: (key: string, fallback: string) => string;
}

const PaymentModesConfig: React.FC = () => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { pageSize: configuredPageSize } = useConfig<BillingConfig>();
  const { paymentModes, error, isLoadingPaymentModes, isValidating } = usePaymentModes();
  const [searchString, setSearchString] = useState('');
  const pageSizes = [10, 20, 30, 40, 50];
  const [pageSize, setPageSize] = useState(configuredPageSize ?? 10);
  const responsiveSize = isDesktop(layout) ? 'lg' : 'sm';

  const handleAddPaymentMode = () => {
    const dispose = showModal('payment-mode-form-modal', {
      closeModal: () => dispose(),
    });
  };

  const handleDeletePaymentMode = (paymentMode: PaymentMode) => {
    const dispose = showModal('delete-payment-mode-modal', {
      paymentModeUuid: paymentMode.uuid,
      paymentModeName: paymentMode.name,
      closeModal: () => dispose(),
    });
  };

  const handleEditPaymentMode = (paymentMode: PaymentMode) => {
    const dispose = showModal('payment-mode-form-modal', {
      editPaymentMode: paymentMode,
      closeModal: () => dispose(),
    });
  };

  const headerData = [
    { key: 'name', header: t('name', 'Name') },
    { key: 'description', header: t('description', 'Description') },
  ];

  const searchResults: PaymentMode[] = useMemo(() => {
    const trimmedSearch = searchString.trim().toLowerCase();
    if (!trimmedSearch) {
      return paymentModes;
    }
    return paymentModes.filter((mode) =>
      [mode.name, mode.description].some((value) => `${value ?? ''}`.toLowerCase().includes(trimmedSearch)),
    );
  }, [paymentModes, searchString]);

  const { paginated, goTo, results, currentPage } = usePagination<PaymentMode>(searchResults, pageSize);

  const rowData = results.map((mode) => ({
    id: mode.uuid,
    name: mode.name,
    description: mode.description || '--',
  }));

  const handleSearch = useCallback(
    (e) => {
      goTo(1);
      setSearchString(e.target.value);
    },
    [goTo, setSearchString],
  );

  if (isLoadingPaymentModes) {
    return (
      <InlineLoading
        status="active"
        iconDescription={getCoreTranslation('loading')}
        description={t('loading', 'Loading data') + '...'}
      />
    );
  }

  if (error) {
    return <ErrorState headerTitle={t('paymentMode', 'Payment mode')} error={error} />;
  }

  if (paymentModes.length === 0) {
    return (
      <EmptyCard
        displayText={t('paymentModes__lower', 'payment modes')}
        headerTitle={t('paymentMode', 'Payment mode')}
        launchForm={handleAddPaymentMode}
      />
    );
  }

  return (
    <div className={styles.standaloneConfigPage}>
      <div className={styles.serviceContainer}>
        <FilterableTableHeader
          handleSearch={handleSearch}
          isValidating={isValidating}
          handleAddPaymentMode={handleAddPaymentMode}
          responsiveSize={responsiveSize}
          t={t}
        />
        <DataTable
          isSortable
          rows={rowData}
          headers={headerData}
          overflowMenuOnHover={isDesktop(layout)}
          size={responsiveSize}
          useZebraStyles={rowData?.length > 1}>
          {({ rows, headers, getHeaderProps, getRowProps, getTableProps }) => (
            <TableContainer>
              <Table {...getTableProps()} aria-label={t('paymentModesList', 'Payment modes list')}>
                <TableHead>
                  <TableRow>
                    {headers.map((header) => (
                      <TableHeader key={header.key} {...getHeaderProps({ header })}>
                        {header.header}
                      </TableHeader>
                    ))}
                    <TableHeader aria-label={getCoreTranslation('actions')} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow key={row.id} {...getRowProps({ row })}>
                      {row.cells.map((cell) => (
                        <TableCell key={cell.id}>{cell.value}</TableCell>
                      ))}
                      <TableCell className="cds--table-column-menu">
                        <OverflowMenu size="lg" flipped>
                          <OverflowMenuItem
                            className={styles.menuItem}
                            itemText={getCoreTranslation('edit')}
                            onClick={() => {
                              const selected = paymentModes.find((p) => p.uuid === row.id);
                              if (selected) {
                                handleEditPaymentMode(selected);
                              }
                            }}
                          />
                          <OverflowMenuItem
                            className={styles.menuItem}
                            itemText={getCoreTranslation('delete')}
                            onClick={() => {
                              const selected = paymentModes.find((p) => p.uuid === row.id);
                              if (selected) {
                                handleDeletePaymentMode(selected);
                              }
                            }}
                          />
                        </OverflowMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DataTable>
        {searchResults?.length === 0 && (
          <div className={styles.filterEmptyState}>
            <Layer level={0}>
              <Tile className={styles.filterEmptyStateTile}>
                <p className={styles.filterEmptyStateContent}>
                  {t('noMatchingPaymentModesToDisplay', 'No matching payment modes to display')}
                </p>
                <p className={styles.filterEmptyStateHelper}>{t('checkFilters', 'Check the filters above')}</p>
              </Tile>
            </Layer>
          </div>
        )}
        {paginated && (
          <Pagination
            forwardText={t('nextPage', 'Next page')}
            backwardText={t('previousPage', 'Previous page')}
            page={currentPage}
            pageSize={pageSize}
            pageSizes={pageSizes}
            totalItems={searchResults?.length}
            className={styles.pagination}
            size={responsiveSize}
            onChange={({ pageSize: newPageSize, page: newPage }) => {
              if (newPageSize !== pageSize) {
                setPageSize(newPageSize);
              }
              if (newPage !== currentPage) {
                goTo(newPage);
              }
            }}
          />
        )}
      </div>
    </div>
  );
};

function FilterableTableHeader({
  handleSearch,
  isValidating,
  handleAddPaymentMode,
  responsiveSize,
  t,
}: FilterableTableHeaderProps) {
  return (
    <>
      <div className={styles.headerContainer}>
        <div>
          <h4>{t('paymentModesConfiguration', 'Payment modes configuration')}</h4>
        </div>
        <div className={styles.backgroundDataFetchingIndicator}>
          <span>{isValidating ? <InlineLoading /> : null}</span>
        </div>
      </div>
      <div className={styles.actionsContainer}>
        <Search
          labelText=""
          placeholder={t('filterTable', 'Filter table')}
          onChange={handleSearch}
          size={responsiveSize}
        />
        <Button renderIcon={Add} onClick={handleAddPaymentMode} kind="primary" size={responsiveSize}>
          {t('addNewPaymentMode', 'Add new payment mode')}
        </Button>
      </div>
    </>
  );
}

export default PaymentModesConfig;
