import type { DataTableProps } from '@medusajs/dashboard/components';
import {
    DataTable as BareTable,
    type DataTableRowData,
    Heading,
    useDataTable,
} from '@medusajs/ui';
import { useNavigate } from 'react-router-dom';

export function DataTable<Row extends DataTableRowData>({
    columns,
    data = [],
    emptyState,
    filterBarContent,
    getRowId,
    heading,
    rowHref,
    rowSelection,
}: DataTableProps<Row>) {
    const navigate = useNavigate();
    const instance = useDataTable({
        columns,
        data,
        getRowId,
        onRowClick: (_event, row) => {
            if (rowHref) {
                void navigate(rowHref(row));
            }
        },
        rowSelection,
    });
    return (
        <BareTable instance={instance}>
            <Heading>{heading}</Heading>
            {filterBarContent}
            <BareTable.Table emptyState={emptyState} />
        </BareTable>
    );
}
