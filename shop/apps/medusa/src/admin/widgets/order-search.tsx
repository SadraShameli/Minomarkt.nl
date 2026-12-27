import { defineWidgetConfig } from '@medusajs/admin-sdk';
import { ChatBubbleLeftRight } from '@medusajs/icons';
import {
    Button,
    Container,
    createDataTableColumnHelper,
    DataTable,
    Heading,
    Input,
    Label,
    Select,
    Text,
    useDataTable,
} from '@medusajs/ui';
import { shortPickupText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState, PayState } from '@minomarkt/shared/values/order';
import {
    keepPreviousData,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';

import { LiveKind } from '~/lib/live-change';
import { OwnerOnly } from '../components/access/owner-only.tsx';
import { OldContent } from '../components/old-content.tsx';
import { SeveralOrders } from '../components/orders/several-orders.tsx';
import { StateBadge } from '../components/orders/state-badge.tsx';
import { LIVE_MS, LIVE_QUERY } from '../lib/fresh.ts';
import { useLive } from '../lib/live.ts';
import { momentText } from '../lib/moment-text.ts';
import { FoundAnswer } from '../lib/orders/answers.ts';
import { ORDER_ADDRESSES } from '../lib/orders/api.ts';
import { ORDER_KEYS } from '../lib/orders/query-keys.ts';
import { readOrders } from '../lib/orders/read.ts';
import {
    type Selection,
    Tick,
    useSelection,
} from '../routes/afhalen/hand-over/selection.tsx';

const ALL = 'all';
const PER_PAGE = 20;
const CALM_MS = 60_000;

const FINISHED: readonly OrderState[] = [
    OrderState.PaymentExpired,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
    OrderState.Cancelled,
];

const FILTERS = [
    'words',
    'dish',
    'state',
    'payState',
    'orderedOn',
    'pickupDay',
    'pickupTime',
] as const;

type Filter = (typeof FILTERS)[number];

interface FieldProps {
    readonly name: Filter;
    readonly onChange: (name: Filter, value: string) => void;
    readonly value: string;
}

const column = createDataTableColumnHelper<OrderInShort>();

function TypedField({ name, onChange, value }: FieldProps) {
    const id = useId();
    const [known, setKnown] = useState(value);
    const [typed, setTyped] = useState(value);
    const { t } = useTranslation('orders');
    if (known !== value) {
        setKnown(value);
        setTyped(value);
    }

    function search(event?: FormEvent): void {
        event?.preventDefault();
        if (typed.trim() !== value) {
            onChange(name, typed.trim());
        }
    }

    return (
        <form
            className="flex flex-col gap-y-1"
            onSubmit={search}
            role="search"
        >
            <Label htmlFor={id} size="xsmall">
                {t(`search.${name}`)}
            </Label>
            <Input
                id={id}
                onBlur={() => search()}
                onChange={({ target }) => setTyped(target.value)}
                size="small"
                type="search"
                value={typed}
            />
        </form>
    );
}

function PickedField({
    name,
    onChange,
    type,
    value,
}: FieldProps & { readonly type: 'date' | 'time' }) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-1">
            <Label htmlFor={id} size="xsmall">
                {t(`search.${name}`)}
            </Label>
            <Input
                id={id}
                onChange={({ target }) => onChange(name, target.value)}
                size="small"
                type={type}
                value={value}
            />
        </div>
    );
}

function StateField({
    name,
    onChange,
    options,
    texts,
    value,
}: FieldProps & {
    readonly options: readonly string[];
    readonly texts: 'payStates' | 'states';
}) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <div className="flex flex-col gap-y-1">
            <Label htmlFor={id} size="xsmall">
                {t(`search.${name}`)}
            </Label>
            <Select
                onValueChange={(wanted) =>
                    onChange(name, wanted === ALL ? '' : wanted)
                }
                size="small"
                value={value || ALL}
            >
                <Select.Trigger id={id}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={ALL}>{t('search.all')}</Select.Item>
                    {options.map((option) => (
                        <Select.Item key={option} value={option}>
                            {t(`${texts}.${option}`)}
                        </Select.Item>
                    ))}
                </Select.Content>
            </Select>
        </div>
    );
}

function Filters({
    onChange,
    question,
}: Pick<FieldProps, 'onChange'> & { readonly question: URLSearchParams }) {
    const of = (name: Filter) => ({
        name,
        onChange,
        value: question.get(name) ?? '',
    });
    return (
        <div className="grid grid-cols-1 gap-3 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4">
            <TypedField {...of('words')} />
            <TypedField {...of('dish')} />
            <StateField
                {...of('state')}
                options={Object.values(OrderState)}
                texts="states"
            />
            <StateField
                {...of('payState')}
                options={Object.values(PayState)}
                texts="payStates"
            />
            <PickedField {...of('orderedOn')} type="date" />
            <PickedField {...of('pickupDay')} type="date" />
            <PickedField {...of('pickupTime')} type="time" />
        </div>
    );
}

function useColumns(selection: Selection) {
    const { t } = useTranslation('orders');
    const show = (
        id: string,
        cell: (order: OrderInShort) => ReactNode,
    ) =>
        column.display({
            cell: ({ row }) => cell(row.original),
            header: t(`search.columns.${id}`),
            id,
        });
    return [
        show('choose', (order) => <Tick order={order} selection={selection} />),
        show('number', ({ id, number }) => (
            <Link
                aria-label={t('card.open', { number })}
                className="text-ui-fg-interactive"
                to={`/orders/${id}`}
            >
                #{number}
            </Link>
        )),
        show('orderedAt', ({ placedAt }) => momentText(placedAt)),
        show('pickup', ({ pickup }) =>
            pickup === null ? t('card.noTime') : shortPickupText(pickup),
        ),
        show('name', ({ name }) => name || t('order.erased')),
        show('state', ({ state }) => <StateBadge state={state} />),
        show('payState', ({ payState, toCollectCents }) =>
            toCollectCents > 0 && payState !== PayState.ToPay
                ? t('board.toCollect', { amount: amountText(toCollectCents) })
                : t(`payStates.${payState}`),
        ),
        show('total', ({ totalCents }) => amountText(totalCents)),
        show('note', ({ customerNote, hasStaffNote }) =>
            hasStaffNote || customerNote !== '' ? (
                <ChatBubbleLeftRight
                    aria-label={
                        hasStaffNote ? t('card.note') : customerNote
                    }
                    role="img"
                />
            ) : null,
        ),
    ];
}

function askedOf(search: URLSearchParams): URLSearchParams {
    return new URLSearchParams(
        [...FILTERS, 'page'].flatMap((name) => {
            const value = search.get(name);
            return value ? [[name, value]] : [];
        }),
    );
}

export default function OrderSearch() {
    const client = useQueryClient();
    const [search, setSearch] = useSearchParams();
    const { t } = useTranslation('orders');
    const question = askedOf(search);
    const queryKey = ORDER_KEYS.search(question.toString());
    const page = Math.max(1, Math.trunc(Number(question.get('page')) || 1));
    const query = useQuery({
        placeholderData: keepPreviousData,
        queryFn: () =>
            readOrders(
                ORDER_ADDRESSES.search(question),
                FoundAnswer,
                client.getQueryData(queryKey) !== undefined,
            ),
        queryKey,
        refetchOnWindowFocus: false,
        ...LIVE_QUERY,
    });
    const { data, isError, isPending, refetch } = query;
    const orders = data?.orders ?? [];
    const everyMs = orders.some(({ state }) => !FINISHED.includes(state))
        ? LIVE_MS
        : CALM_MS;
    useLive(
        [LiveKind.Order, LiveKind.Refund],
        [ORDER_KEYS.searches],
        everyMs,
    );
    const selection = useSelection(orders);

    function change(name: Filter | 'page', value: string): void {
        const next = new URLSearchParams(search);
        if (value === '') {
            next.delete(name);
        } else {
            next.set(name, value);
        }
        if (name !== 'page') {
            next.delete('page');
        }
        setSearch(next, { replace: true });
    }

    function clear(): void {
        const next = new URLSearchParams(search);
        for (const name of [...FILTERS, 'page']) {
            next.delete(name);
        }
        setSearch(next, { replace: true });
    }

    const instance = useDataTable({
        autoResetPageIndex: false,
        columns: useColumns(selection),
        data: orders,
        getRowId: ({ id }) => id,
        isLoading: isPending,
        pagination: {
            onPaginationChange: ({ pageIndex }) =>
                change('page', String(pageIndex + 1)),
            state: {
                pageIndex: page - 1,
                pageSize: data?.perPage ?? PER_PAGE,
            },
        },
        rowCount: data?.total ?? 0,
    });

    return (
        <Container className="p-0">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <Heading>{t('search.title')}</Heading>
                <div className="flex flex-wrap gap-2">
                    {FILTERS.some((name) => question.has(name)) && (
                        <Button
                            onClick={clear}
                            size="small"
                            variant="transparent"
                        >
                            {t('search.clear')}
                        </Button>
                    )}
                    <OwnerOnly>
                        <Button asChild size="small" variant="secondary">
                            <Link to="/cijfers?tab=orders">
                                {t('search.download')}
                            </Link>
                        </Button>
                    </OwnerOnly>
                </div>
            </div>
            <Filters onChange={change} question={question} />
            <OldContent
                className="mx-6 mb-4"
                everyMs={everyMs}
                query={query}
            />
            {isError && data === undefined ? (
                <div
                    className="flex flex-col items-start gap-y-4 px-6 py-4"
                    role="alert"
                >
                    <Text size="small">{t('faults.list')}</Text>
                    <Button
                        onClick={() => void refetch()}
                        size="small"
                        variant="secondary"
                    >
                        {t('faults.retry')}
                    </Button>
                </div>
            ) : (
                <DataTable instance={instance}>
                    <DataTable.Table
                        emptyState={{
                            empty: { heading: t('empty.search') },
                            filtered: { heading: t('empty.search') },
                        }}
                    />
                    <DataTable.Pagination
                        translations={{
                            next: t('search.pages.next'),
                            of: t('search.pages.of'),
                            pages: t('search.pages.pages'),
                            prev: t('search.pages.prev'),
                            results: t('search.pages.results'),
                        }}
                    />
                </DataTable>
            )}
            <SeveralOrders
                chosen={selection.chosen}
                onDone={selection.clear}
            />
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'order-search',
    zone: 'order.list',
});
