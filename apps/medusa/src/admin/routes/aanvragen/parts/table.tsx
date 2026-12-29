import { DataTable } from '@medusajs/dashboard/components';
import {
    Checkbox,
    CommandBar,
    createDataTableColumnHelper,
    type DataTableRowSelectionState,
    StatusBadge,
    Text,
} from '@medusajs/ui';
import { momentText } from '@minomarkt/shared/format';
import type { RequestForStaff } from '@minomarkt/shared/shapes/requests';
import {
    type RequestAction,
    SignupState,
} from '@minomarkt/shared/values/requests';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { PER_PAGE } from '~/admin/lib/list-question';
import { hideSearchIcon } from '~/admin/lib/search-icon';
import {
    MANY_ACTIONS,
    type RequestView,
} from '~/workflows/requests/request-views';

import { previewOf, senderOf, statusOf } from './read';

const SHORTCUTS: Readonly<Partial<Record<RequestAction, string>>> = {
    delete: 'd',
    read: 'g',
    restore: 'i',
    spam: 's',
    trash: 'p',
    unread: 'o',
};

const COLORS: Readonly<Record<string, 'blue' | 'green' | 'grey' | 'orange'>> = {
    closed: 'grey',
    open: 'orange',
    [SignupState.Accepted]: 'green',
    [SignupState.Cancelled]: 'grey',
    [SignupState.Confirming]: 'blue',
    [SignupState.Failed]: 'orange',
    [SignupState.Pending]: 'blue',
    [SignupState.Processing]: 'blue',
};

export function RequestStatus({
    request,
}: {
    readonly request: RequestForStaff;
}) {
    const { t } = useTranslation('requests');
    const status = statusOf(request);
    return status === null ? null : (
        <StatusBadge color={COLORS[status] ?? 'grey'}>
            {t(`status.${status}`)}
        </StatusBadge>
    );
}

const column = createDataTableColumnHelper<RequestForStaff>();

function pageOf({ id }: Pick<RequestForStaff, 'id'>): string {
    return `/aanvragen/${encodeURIComponent(id)}`;
}

interface RequestsTableProps {
    readonly filters: ReactNode;
    readonly isLoading: boolean;
    readonly isOwner: boolean;
    readonly onHandle: (
        action: RequestAction,
        requests: readonly RequestForStaff[],
    ) => Promise<void>;
    readonly requests: readonly RequestForStaff[];
    readonly total: number;
    readonly view: RequestView;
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
                        <Link
                            onClick={(event) => event.stopPropagation()}
                            to={pageOf(request)}
                        >
                            <bdi>{senderOf(request) ?? t('unknownSender')}</bdi>
                        </Link>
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
                cell: ({ row }) => <bdi>{previewOf(row.original)}</bdi>,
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
    requests,
    total,
    view,
}: RequestsTableProps) {
    const { t } = useTranslation('requests');
    const [selection, setSelection] = useState<DataTableRowSelectionState>({});
    const place = useRef<HTMLDivElement>(null);

    useEffect(() => {
        hideSearchIcon(place.current);
    }, [isLoading]);

    const chosen = requests.filter(({ id }) => selection[id]);

    async function handle(action: RequestAction): Promise<void> {
        await onHandle(action, chosen);
        setSelection({});
    }

    const empty = { heading: t('empty') };

    return (
        <>
            <div ref={place}>
                <DataTable
                    columns={useColumns(isOwner)}
                    data={[...requests]}
                    emptyState={{ empty, filtered: empty }}
                    filterBarContent={filters}
                    getRowId={({ id }) => id}
                    isLoading={isLoading}
                    pageSize={PER_PAGE}
                    rowCount={total}
                    rowHref={pageOf}
                    rowSelection={{
                        onRowSelectionChange: setSelection,
                        state: Object.fromEntries(
                            chosen.map(({ id }) => [id, true]),
                        ),
                    }}
                />
            </div>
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
        </>
    );
}
