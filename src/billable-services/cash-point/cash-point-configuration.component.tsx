import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DataTable,
  InlineLoading,
  Layer,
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
  getCoreTranslation,
  isDesktop,
  openmrsFetch,
  restBaseUrl,
  showModal,
  showSnackbar,
  useConfig,
  useLayoutType,
  usePagination,
} from '@openmrs/esm-framework';
import { type BillingConfig } from '../../config-schema';
import styles from '../billable-services.scss';

interface CashPoint {
  uuid: string;
  name: string;
  location?: { display: string } | null;
}

interface FilterableTableHeaderProps {
  handleSearch: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleAddCashPoint: () => void;
  responsiveSize: 'sm' | 'md' | 'lg';
  t: (key: string, fallback: string) => string;
}

const CashPointConfiguration: React.FC = () => {
  const { t } = useTranslation();
  const layout = useLayoutType();
  const { pageSize: configuredPageSize } = useConfig<BillingConfig>();
  const [cashPoints, setCashPoints] = useState<Array<CashPoint>>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchString, setSearchString] = useState('');
  const pageSizes = [10, 20, 30, 40, 50];
  const [pageSize, setPageSize] = useState(configuredPageSize ?? 10);
  const responsiveSize = isDesktop(layout) ? 'lg' : 'sm';

  const fetchCashPoints = useCallback(async () => {
    try {
      const response = await openmrsFetch(`${restBaseUrl}/billing/cashPoint?v=full`);
      setCashPoints(response.data.results || []);
    } catch (err) {
      showSnackbar({
        title: getCoreTranslation('error'),
        subtitle: t('errorFetchingCashPoints', 'An error occurred while fetching cash points.'),
        kind: 'error',
        isLowContrast: false,
      });
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchCashPoints();
  }, [fetchCashPoints]);

  const handleAddCashPoint = () => {
    const dispose = showModal('add-cash-point-modal', {
      onCashPointAdded: fetchCashPoints,
      closeModal: () => dispose(),
    });
  };

  const headerData = [
    { key: 'name', header: t('name', 'Name') },
    { key: 'location', header: t('location', 'Location') },
  ];

  const searchResults: Array<CashPoint> = useMemo(() => {
    const trimmedSearch = searchString.trim().toLowerCase();
    if (!trimmedSearch) {
      return cashPoints;
    }
    return cashPoints.filter((point) =>
      [point.name, point.location?.display ?? ''].some((value) => value.toLowerCase().includes(trimmedSearch)),
    );
  }, [cashPoints, searchString]);

  const { paginated, goTo, results, currentPage } = usePagination<CashPoint>(searchResults, pageSize);

  const rowData = results.map((point) => ({
    id: point.uuid,
    name: point.name,
    location: point.location ? point.location.display : 'None',
  }));

  const handleSearch = useCallback(
    (e) => {
      goTo(1);
      setSearchString(e.target.value);
    },
    [goTo, setSearchString],
  );

  if (isLoading) {
    return (
      <InlineLoading
        status="active"
        iconDescription={getCoreTranslation('loading')}
        description={t('loading', 'Loading data') + '...'}
      />
    );
  }

  if (cashPoints.length === 0) {
    return (
      <EmptyCard
        displayText={t('cashPoints__lower', 'cash points')}
        headerTitle={t('cashPointConfiguration', 'Cash point configuration')}
        launchForm={handleAddCashPoint}
      />
    );
  }

  return (
    <div className={styles.standaloneConfigPage}>
      <div className={styles.serviceContainer}>
        <FilterableTableHeader
          handleSearch={handleSearch}
          handleAddCashPoint={handleAddCashPoint}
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
              <Table {...getTableProps()} aria-label={t('cashPointsList', 'Cash points list')}>
                <TableHead>
                  <TableRow>
                    {headers.map((header) => (
                      <TableHeader key={header.key} {...getHeaderProps({ header })}>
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
        {searchResults?.length === 0 && (
          <div className={styles.filterEmptyState}>
            <Layer level={0}>
              <Tile className={styles.filterEmptyStateTile}>
                <p className={styles.filterEmptyStateContent}>
                  {t('noMatchingCashPointsToDisplay', 'No matching cash points to display')}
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

function FilterableTableHeader({ handleSearch, handleAddCashPoint, responsiveSize, t }: FilterableTableHeaderProps) {
  return (
    <>
      <div className={styles.headerContainer}>
        <div>
          <h4>{t('cashPointConfiguration', 'Cash point configuration')}</h4>
        </div>
      </div>
      <div className={styles.actionsContainer}>
        <Search
          labelText=""
          placeholder={t('filterTable', 'Filter table')}
          onChange={handleSearch}
          size={responsiveSize}
        />
        <Button renderIcon={Add} onClick={handleAddCashPoint} kind="primary" size={responsiveSize}>
          {t('addNewCashPoint', 'Add new cash point')}
        </Button>
      </div>
    </>
  );
}

export default CashPointConfiguration;
