import {
  Box,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
} from '@mui/material';
import { errorMessage } from '../api/auth.js';
import EmptyState from './EmptyState.jsx';
import ErrorState from './ErrorState.jsx';
import { TableSkeleton } from './Skeletons.jsx';

export const PAGE_SIZES = [10, 20, 50, 100];

// One list from the API, in every state: skeleton while loading, error with Try again, empty
// state, or a table with a sticky header and pagination.
// - `query`: a useResourceList result ({ data: { data, meta } }).
// - `columns`: [{ key, label, render(row), align, width, sx }].
// - `empty`: EmptyState props for a list with no rows.
// - `onPageChange(page)` / `onPageSizeChange(size)`: pages count from 1, like the API.
// - `rowProps(row)`: extra TableRow props (e.g. `selected`).
export default function ResourceTable({
  label,
  query,
  columns,
  empty,
  errorTitle,
  onPageChange,
  onPageSizeChange,
  rowProps,
  maxHeight = 640,
}) {
  if (query.isPending) {
    return (
      <Box sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.5 }}>
        <TableSkeleton rows={5} columns={Math.min(columns.length, 5)} />
      </Box>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={errorTitle}
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
      />
    );
  }

  const rows = Array.isArray(query.data?.data) ? query.data.data : [];
  const meta = query.data?.meta ?? { page: 1, pageSize: rows.length, total: rows.length };

  if (rows.length === 0 && meta.page === 1) {
    return <EmptyState {...empty} />;
  }

  return (
    <Box sx={{ position: 'relative' }}>
      {query.isFetching && query.isPlaceholderData && (
        <LinearProgress
          aria-label="Loading"
          sx={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 3, height: 3 }}
        />
      )}
      <TableContainer sx={{ maxHeight, borderTop: 1, borderColor: 'divider' }}>
        <Table stickyHeader size="small" aria-label={label}>
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.align}
                  sx={{ width: column.width, whiteSpace: 'nowrap', py: 1.25 }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} sx={{ py: 4, textAlign: 'center' }}>
                  No rows on this page. Go back to an earlier page.
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id} hover {...rowProps?.(row)}>
                {columns.map((column) => (
                  <TableCell key={column.key} align={column.align} sx={{ py: 1.25, ...column.sx }}>
                    {column.render(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={meta.total}
        page={Math.max(0, meta.page - 1)}
        rowsPerPage={meta.pageSize}
        rowsPerPageOptions={PAGE_SIZES}
        onPageChange={(event, page) => onPageChange(page + 1)}
        onRowsPerPageChange={(event) => onPageSizeChange(Number(event.target.value))}
        sx={{ borderTop: 1, borderColor: 'divider' }}
      />
    </Box>
  );
}
