import {
    Checkbox,
    CommandBar,
    createDataTableColumnHelper,
    DataTable,
    type DataTableRowSelectionState,
    Text,
    useDataTable,
} from '@medusajs/ui';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import type { RequestAction } from '@minomarkt/shared/values/requests';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
    MANY_ACTIONS,
    type RequestView,
} from '../../../../workflows/requests/request-views.ts';
import { momentText } from '../../../lib/moment-text.ts';
import { previewOf, senderOf } from './read.ts';
import { RequestStatus } from './status.tsx';

const PER_PAGE = 20;

const SHORTCUTS: Readonly<Partial<Record<RequestAction, string>>> = {
    delete: 'd',
    read: 'g',
    restore: 'i',
    spam: 's',
    trash: 'p',
    unread: 'o',
};

const column = createDataTableColumnHelper<RequestForStaff>();

interface RequestsTableProps {
    readonly filters: ReactNode;
    readonly isLoading: boolean;
    readonly isOwner: boolean;
    readonly onHandle: (
        action: RequestAction,
        requests: readonly RequestForStaff[],
    ) => Promise<void>;
    readonly onOpen: (id: string) => void;
    readonly onPage: (page: number) => void;
    readonly onWords: (words: string) => void;
    readonly page: number;
    readonly requests: readonly RequestForStaff[];
    readonly total: number;
    readonly view: RequestView;
    readonly words: string;
}

function useColumns(isOwner: boolean) {
    const { t } = useTranslation('requests');
    return useMemo(
        () => [
            ...(isOwner
                ? [
                      column.select({
                          cell: ({ row }) => (
                              <Checkbox
                                  aria-label={t('select', {
                                      sender:
                                          senderOf(row.original) ??
                                          t('unknownSender'),
                                  })}
                                  checked={row.getIsSelected()}
                                  onCheckedChange={(checked) =>
                                      row.toggleSelected(checked === true)
                                  }
                                  onClick={(event) => event.stopPropagation()}
                              />
                          ),
                          header: ({ table }) => (
                              <Checkbox
                                  aria-label={t('selectAll')}
                                  checked={table.getIsAllPageRowsSelected()}
                                  onCheckedChange={(checked) =>
                                      table.toggleAllPageRowsSelected(
                                          checked === true,
                                      )
                                  }
                              />
                          ),
                      }),
                  ]
                : []),
            column.display({
                cell: ({ row: { original: request } }) => (
                    <Text
                        size="small"
                        weight={request.read ? 'regular' : 'plus'}
                    >
                        {!request.read && (
                            <span className="sr-only">{t('unreadMark')}: </span>
                        )}
                        {senderOf(request) ?? t('unknownSender')}
                    </Text>
                ),
                header: t('columns.sender'),
                id: 'sender',
            }),
            column.display({
                cell: ({ row }) => t(`forms.${row.original.form}`),
                header: t('columns.form'),
                id: 'form',
            }),
            column.display({
                cell: ({ row }) => previewOf(row.original),
                header: t('columns.message'),
                id: 'message',
                maxSize: 360,
            }),
            column.display({
                cell: ({ row }) => <RequestStatus request={row.original} />,
                header: t('columns.status'),
                id: 'status',
            }),
            column.display({
                cell: ({ row }) => row.original.assignedTo?.name ?? '',
                header: t('columns.assignedTo'),
                id: 'assignedTo',
            }),
            column.display({
                cell: ({ row }) => momentText(row.original.sentAt),
                header: t('columns.sentAt'),
                id: 'sentAt',
            }),
        ],
        [isOwner, t],
    );
}

export function RequestsTable({
    filters,
    isLoading,
    isOwner,
    onHandle,
    onOpen,
    onPage,
    onWords,
    page,
    requests,
    total,
    view,
    words,
}: RequestsTableProps) {
    const { t } = useTranslation('requests');
    const [selection, setSelection] = useState<DataTableRowSelectionState>({});

    const chosen = requests.filter(({ id }) => selection[id]);

    async function handle(action: RequestAction): Promise<void> {
        await onHandle(action, chosen);
        setSelection({});
    }

    const instance = useDataTable({
        autoResetPageIndex: false,
        columns: useColumns(isOwner),
        data: [...requests],
        getRowId: ({ id }) => id,
        isLoading,
        onRowClick: (_event, { id }) => onOpen(id),
        pagination: {
            onPaginationChange: ({ pageIndex }) => onPage(pageIndex + 1),
            state: { pageIndex: page - 1, pageSize: PER_PAGE },
        },
        rowCount: total,
        rowSelection: {
            onRowSelectionChange: setSelection,
            state: Object.fromEntries(chosen.map(({ id }) => [id, true])),
        },
        search: { onSearchChange: onWords, state: words },
    });

    return (
        <DataTable instance={instance}>
            <DataTable.Toolbar className="flex flex-col items-start justify-between gap-2 md:flex-row md:items-center">
                <div className="flex flex-wrap gap-2">{filters}</div>
                <DataTable.Search placeholder={t('filters.search')} />
            </DataTable.Toolbar>
            <DataTable.Table
                emptyState={{
                    empty: { heading: t('empty') },
                    filtered: { heading: t('empty') },
                }}
            />
            <DataTable.Pagination
                translations={{
                    next: t('pages.next'),
                    of: t('pages.of'),
                    pages: t('pages.pages'),
                    prev: t('pages.prev'),
                    results: t('pages.results'),
                }}
            />
            <CommandBar open={chosen.length > 0}>
                <CommandBar.Bar className="max-w-[calc(100vw-1rem)] flex-wrap justify-center rounded-2xl sm:flex-nowrap sm:rounded-full">
                    <CommandBar.Value>
                        {t('selected', { count: chosen.length })}
                    </CommandBar.Value>
                    {MANY_ACTIONS[view].map((action) => (
                        <CommandBar.Command
                            action={() => handle(action)}
                            key={action}
                            label={t(`actions.${action}`)}
                            shortcut={SHORTCUTS[action] ?? ''}
                        />
                    ))}
                </CommandBar.Bar>
            </CommandBar>
        </DataTable>
    );
}
