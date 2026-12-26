import {
    createDataTableColumnHelper,
    DataTable,
    Text,
    useDataTable,
} from '@medusajs/ui';
import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { isActive } from '../../../modules/printing/job-machine.ts';
import type {
    PrintJobView,
    PrintStationView,
} from '../../../workflows/printing/read/board-shape.ts';
import { StateBadge } from '../../components/orders/state-badge.tsx';
import { JobBadge } from '../../components/printing/job-badge.tsx';
import { JobButtons } from '../../components/printing/job-buttons.tsx';
import { momentText } from '../../lib/moment-text.ts';
import { ageText } from '../../lib/printing/show-jobs.ts';

const column = createDataTableColumnHelper<PrintJobView>();

const euros = new Intl.NumberFormat('nl-NL', {
    currency: 'EUR',
    style: 'currency',
});
const CENTS_IN_EURO = 100;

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

function OrderCell({ job: { id, order, orderId } }: CellProps) {
    const { now, onSelect, selectedId } = useQueue();
    const { t } = useTranslation(['printing', 'orders']);
    return (
        <div className="flex flex-col items-start gap-y-1 py-3">
            <button
                aria-current={id === selectedId}
                className="txt-compact-small-plus text-left underline-offset-2 hover:underline aria-[current=true]:underline"
                onClick={(event) => {
                    event.stopPropagation();
                    onSelect(id);
                }}
                type="button"
            >
                {order
                    ? `#${order.number} ${order.customerName}`
                    : t('board.unreadable')}
            </button>
            {order && (
                <>
                    <Text size="small" weight="plus">
                        {euros.format(order.totalCents / CENTS_IN_EURO)}
                    </Text>
                    <a
                        className="txt-small underline"
                        href={`/app/orders/${orderId}`}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {t('board.created')}: {momentText(order.placedAt)}
                    </a>
                    <Text size="xsmall">
                        {t('board.ago', { time: ageText(order.placedAt, now) })}
                    </Text>
                    <Text size="xsmall">
                        {t('board.payment')}:{' '}
                        {t(`orders:payStates.${order.payState}`)} ·{' '}
                        {t(`ways.${order.method ?? order.way}`)}
                    </Text>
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
        <div className="flex flex-col gap-y-1 py-3">
            <Text size="small" weight="plus">
                {pickup ? momentText(pickup.startsAt) : t('board.noPickup')}
            </Text>
            {pickup && (
                <Text size="xsmall">
                    {t('board.deadline')}: {momentText(pickup.endsAt)}
                </Text>
            )}
            {isOverdue && (
                <Text className="text-ui-tag-orange-text" size="small">
                    {t('board.overdue')}
                </Text>
            )}
            <Text size="xsmall">
                {station?.name ?? t('stations.none')} · {t(`papers.${job.paper}`)}
            </Text>
        </div>
    );
}

function StateCell({ job }: CellProps) {
    const { t } = useTranslation('printing');
    return (
        <div className="flex flex-col items-start gap-y-1 py-3">
            <JobBadge state={job.state} />
            <Text size="xsmall">
                <time dateTime={job.changedAt}>
                    {momentText(job.changedAt)}
                </time>
                {job.attempt > 0 && ` · ${t('board.attempt')} ${job.attempt}`}
            </Text>
            <Text className="whitespace-normal" size="xsmall">
                {job.message}
            </Text>
        </div>
    );
}

function ActionsCell({ job }: CellProps) {
    const { settings } = useQueue();
    return <JobButtons job={job} settings={settings} />;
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
            column.display({
                cell: ({ row }) => <ActionsCell job={row.original} />,
                header: t('columns.actions'),
                id: 'actions',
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
                    <DataTable.Search placeholder={t('board.search')} />
                </DataTable.Toolbar>
                <DataTable.Table emptyState={{ empty, filtered: empty }} />
            </DataTable>
        </QueueContext>
    );
}
