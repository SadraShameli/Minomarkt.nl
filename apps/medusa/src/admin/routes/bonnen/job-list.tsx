import {
    createDataTableColumnHelper,
    DataTable,
    StatusBadge,
    Text,
    useDataTable,
} from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { momentText } from '@minomarkt/shared/format';
import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { PayState } from '@minomarkt/shared/values/order';
import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { StateBadge } from '~/admin/components/orders/state-badge';
import { JobBadge } from '~/admin/components/printing/job-badge';
import { JobButtons } from '~/admin/components/printing/job-buttons';
import { ageText } from '~/admin/lib/printing/show-jobs';
import { hideSearchIcon } from '~/admin/lib/search-icon';
import { isActive } from '~/modules/printing/job-machine';
import type {
    PrintedOrder,
    PrintJobView,
    PrintStationView,
} from '~/workflows/printing/read/board-shape';

const column = createDataTableColumnHelper<PrintJobView>();

interface Queue {
    readonly now: Date;
    readonly onSelect: (id: string) => void;
    readonly selectedId: string | null;
    readonly settings: PrintingSettings;
    readonly stations: readonly PrintStationView[];
}

interface JobListProps extends Queue {
    readonly jobs: readonly PrintJobView[];
    readonly onWords: (words: string) => void;
    readonly words: string;
}

interface CellProps {
    readonly job: PrintJobView;
}

const QueueContext = createContext<Queue | null>(null);

function useQueue(): Queue {
    const queue = useContext(QueueContext);
    if (queue === null) {
        throw new Error('A cell of the print queue stands outside its list');
    }
    return queue;
}

function Payment({ order }: { readonly order: PrintedOrder }) {
    const {
        method,
        openCents,
        owedCents,
        payState,
        toCollectCents,
        totalCents,
        way,
    } = order;
    const { t } = useTranslation(['printing', 'orders']);
    const isPartPaid = payState === PayState.Paid && toCollectCents > 0;
    return (
        <>
            <Text size="xsmall">
                {t('board.payment')}:{' '}
                {isPartPaid
                    ? t('board.partPaid', {
                          amount: amountText(totalCents - toCollectCents),
                      })
                    : t(`orders:payStates.${payState}`)}{' '}
                · {t(`ways.${method ?? way}`)}
            </Text>
            {toCollectCents > 0 && payState !== PayState.ToPay && (
                <Text size="small" weight="plus">
                    {t('board.toPay', { amount: amountText(toCollectCents) })}
                </Text>
            )}
            {-openCents > owedCents && (
                <Text size="xsmall">
                    {t('board.toReturn', {
                        amount: amountText(-openCents - owedCents),
                    })}
                </Text>
            )}
            {owedCents > 0 && (
                <Text size="small" weight="plus">
                    {t('board.owed', { amount: amountText(owedCents) })}
                </Text>
            )}
        </>
    );
}

function OrderCell({ job: { id, order, orderId } }: CellProps) {
    const { now, onSelect, selectedId } = useQueue();
    const { t } = useTranslation(['printing', 'orders']);
    return (
        <div className="flex w-52 flex-col items-start gap-y-1 py-3 whitespace-normal">
            <button
                aria-current={id === selectedId}
                className="txt-compact-small-plus text-left underline-offset-2 hover:underline aria-[current=true]:underline"
                onClick={(event) => {
                    event.stopPropagation();
                    onSelect(id);
                }}
                type="button"
            >
                {order ? (
                    <>
                        #{order.number} <bdi>{order.customerName}</bdi>
                    </>
                ) : (
                    t('board.unreadable')
                )}
            </button>
            {order && (
                <>
                    <Text size="small" weight="plus">
                        {amountText(order.totalCents)}
                    </Text>
                    <Link
                        className="txt-small underline"
                        onClick={(event) => event.stopPropagation()}
                        to={`/orders/${orderId}`}
                    >
                        {t('board.created')}: {momentText(order.placedAt)}
                    </Link>
                    <Text size="xsmall">
                        {t('board.ago', { time: ageText(order.placedAt, now) })}
                    </Text>
                    <Payment order={order} />
                    <StateBadge state={order.state} />
                </>
            )}
        </div>
    );
}

function PickupCell({ job }: CellProps) {
    const { now, stations } = useQueue();
    const { t } = useTranslation('printing');
    const station = stations.find(({ id }) => id === job.stationId);
    const pickup = job.order?.pickup ?? null;
    const isOverdue =
        pickup !== null && new Date(pickup.endsAt) < now && isActive(job);
    return (
        <div className="flex w-48 flex-col gap-y-1 py-3 whitespace-normal">
            <Text size="small" weight="plus">
                {pickup ? momentText(pickup.startsAt) : t('board.noPickup')}
            </Text>
            {pickup && (
                <Text size="xsmall">
                    {t('board.deadline')}: {momentText(pickup.endsAt)}
                </Text>
            )}
            {isOverdue && (
                <StatusBadge className="self-start" color="orange">
                    {t('board.overdue')}
                </StatusBadge>
            )}
            <Text size="xsmall">
                {station?.name ?? t('stations.none')} ·{' '}
                {t(`papers.${job.paper}`)}
            </Text>
        </div>
    );
}

function StateCell({ job }: CellProps) {
    const { settings } = useQueue();
    const { t } = useTranslation('printing');
    return (
        <div className="flex w-60 flex-col items-start gap-y-1 py-3 whitespace-normal">
            <JobBadge state={job.state} />
            <Text size="xsmall">
                <time dateTime={job.changedAt}>
                    {momentText(job.changedAt)}
                </time>
                {job.attempt > 0 && ` · ${t('board.attempt')} ${job.attempt}`}
            </Text>
            <Text size="xsmall">{job.message}</Text>
            <JobButtons job={job} settings={settings} />
        </div>
    );
}

export function JobList({ jobs, onWords, words, ...queue }: JobListProps) {
    const { t } = useTranslation('printing');
    const columns = useMemo(
        () => [
            column.display({
                cell: ({ row }) => <OrderCell job={row.original} />,
                header: t('columns.order'),
                id: 'order',
            }),
            column.display({
                cell: ({ row }) => <PickupCell job={row.original} />,
                header: t('columns.pickup'),
                id: 'pickup',
            }),
            column.display({
                cell: ({ row }) => <StateCell job={row.original} />,
                header: t('columns.state'),
                id: 'state',
            }),
        ],
        [t],
    );
    const table = useDataTable({
        columns,
        data: [...jobs],
        getRowId: ({ id }) => id,
        onRowClick: (_event, { id }) => queue.onSelect(id),
        rowCount: jobs.length,
        search: { onSearchChange: onWords, state: words },
    });
    const empty = { heading: t('board.empty') };

    return (
        <QueueContext value={queue}>
            <DataTable instance={table}>
                <DataTable.Toolbar>
                    <div ref={hideSearchIcon}>
                        <DataTable.Search
                            className="min-w-80"
                            placeholder={t('board.search')}
                        />
                    </div>
                </DataTable.Toolbar>
                <DataTable.Table emptyState={{ empty, filtered: empty }} />
            </DataTable>
        </QueueContext>
    );
}
