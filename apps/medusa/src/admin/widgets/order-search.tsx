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
    useDataTable,
} from '@medusajs/ui';
import { shortPickupText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { momentText } from '@minomarkt/shared/format';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState, PayState } from '@minomarkt/shared/values/order';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { type ReactNode, type SubmitEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import { OwnerOnly } from '~/admin/components/access/owner-only';
import { readFromShop, repeatOf } from '~/admin/components/access/read-shop';
import { Choice, FilterField } from '~/admin/components/filters';
import { NotRead } from '~/admin/components/not-read';
import { OldContent } from '~/admin/components/old-content';
import { SeveralOrders } from '~/admin/components/orders/several-orders';
import { StateBadge } from '~/admin/components/orders/state-badge';
import { usePageWords } from '~/admin/components/pages';
import { useQuestion } from '~/admin/components/reports/use-question';
import {
    ASKS_AGAIN,
    LIVE_MS,
    LIVE_QUERY,
    wasNeverRead,
} from '~/admin/lib/fresh';
import { FoundAnswer } from '~/admin/lib/orders/answers';
import { ORDER_ADDRESSES } from '~/admin/lib/orders/api';
import { ORDER_KEYS } from '~/admin/lib/orders/use-order';
import { hideSearchIcon } from '~/admin/lib/search-icon';
import {
    type Selection,
    Tick,
    useSelection,
} from '~/admin/routes/afhalen/hand-over/selection';

const PAGE = 'page';
const PER_PAGE = 20;
const CALM_MS = 60_000;

const FINISHED: ReadonlySet<OrderState> = new Set([
    OrderState.PaymentExpired,
    OrderState.PickedUp,
    OrderState.NotPickedUp,
    OrderState.Cancelled,
]);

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

    function search(event?: SubmitEvent): void {
        event?.preventDefault();
        if (typed.trim() !== value) {
            onChange(name, typed.trim());
        }
    }

    return (
        <form
            className="flex flex-col gap-y-1"
            onSubmit={search}
            ref={hideSearchIcon}
            role="search"
        >
            <Label htmlFor={id} size="small">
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

function Filters({
    onChange,
    chosenOf,
}: Pick<FieldProps, 'onChange'> & {
    readonly chosenOf: (name: Filter) => string;
}) {
    const { t } = useTranslation('orders');
    const of = (name: Filter) => ({ name, onChange, value: chosenOf(name) });
    const pickedOf = (name: Filter) => ({
        label: t(`search.${name}`),
        onChange: (value: string) => onChange(name, value),
        value: chosenOf(name),
    });
    const listOf = (name: Filter) => ({
        ...pickedOf(name),
        all: t('search.all'),
        isWide: true,
    });
    return (
        <div className="grid grid-cols-1 gap-3 px-6 py-4 sm:grid-cols-2 lg:grid-cols-4">
            <TypedField {...of('words')} />
            <TypedField {...of('dish')} />
            <Choice
                {...listOf('state')}
                choices={Object.values(OrderState).map((state) => [
                    state,
                    t(`states.${state}`),
                ])}
            />
            <Choice
                {...listOf('payState')}
                choices={Object.values(PayState).map((state) => [
                    state,
                    t(`payStates.${state}`),
                ])}
            />
            <FilterField {...pickedOf('orderedOn')} />
            <FilterField {...pickedOf('pickupDay')} />
            <FilterField {...pickedOf('pickupTime')} type="time" />
        </div>
    );
}

function useColumns(selection: Selection) {
    const { t } = useTranslation('orders');
    const show = (id: string, cell: (order: OrderInShort) => ReactNode) =>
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
        show('name', ({ name }) => <bdi>{name || t('order.erased')}</bdi>),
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
                    aria-label={hasStaffNote ? t('card.note') : customerNote}
                    role="img"
                />
            ) : null,
        ),
    ];
}

function askEveryMs(found: FoundAnswer | undefined): number {
    return found?.orders.some(({ state }) => !FINISHED.has(state))
        ? LIVE_MS
        : CALM_MS;
}

export default function OrderSearch() {
    const { change, valueOf: chosenOf } = useQuestion();
    const { t } = useTranslation('orders');
    const question = new URLSearchParams(
        [...FILTERS, PAGE].flatMap((name) => {
            const value = chosenOf(name);
            return value === '' ? [] : [[name, value]];
        }),
    );
    const page = Math.max(1, Math.trunc(Number(chosenOf(PAGE)) || 1));
    const query = useQuery({
        placeholderData: keepPreviousData,
        queryFn: (context) =>
            readFromShop(
                ORDER_ADDRESSES.search(question),
                FoundAnswer,
                repeatOf(context),
            ),
        queryKey: ORDER_KEYS.search(question.toString()),
        ...ASKS_AGAIN,
        refetchInterval: ({ state }) => askEveryMs(state.data),
        ...LIVE_QUERY,
    });
    const { data, isPending } = query;
    const orders = data?.orders ?? [];
    const everyMs = askEveryMs(data);
    const selection = useSelection(orders);
    const pageWords = usePageWords();

    function clear(): void {
        change(
            Object.fromEntries([...FILTERS, PAGE].map((name) => [name, null])),
        );
    }

    const instance = useDataTable({
        autoResetPageIndex: false,
        columns: useColumns(selection),
        data: orders,
        getRowId: ({ id }) => id,
        isLoading: isPending,
        pagination: {
            onPaginationChange: ({ pageIndex }) =>
                change({ [PAGE]: String(pageIndex + 1) }),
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
                    {FILTERS.some((name) => chosenOf(name) !== '') && (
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
            <Filters
                onChange={(name, value) =>
                    change({ [name]: value, [PAGE]: null })
                }
                chosenOf={chosenOf}
            />
            <OldContent className="mx-6 mb-4" everyMs={everyMs} query={query} />
            {wasNeverRead(query) ? (
                <NotRead className="px-6 py-4" query={query} />
            ) : (
                <DataTable instance={instance}>
                    <DataTable.Table
                        emptyState={{
                            empty: { heading: t('empty.search') },
                            filtered: { heading: t('empty.search') },
                        }}
                    />
                    <DataTable.Pagination translations={pageWords} />
                </DataTable>
            )}
            <SeveralOrders chosen={selection.chosen} onDone={selection.clear} />
        </Container>
    );
}

export const config = defineWidgetConfig({
    id: 'order-search',
    zone: 'order.list',
});
