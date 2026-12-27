import {
    OwnOrderKind,
    type OwnOrders,
    OwnOrdersQuestion,
} from '@minomarkt/shared/shapes/account';

import type { ListChoice } from '~/components/page/list-bar';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

export const OrdersParameter = {
    Kind: 'soort',
    Page: 'pagina',
    Search: 'zoek',
} as const;

const ORDERS_PER_PAGE = 10;

const KINDS = [
    { kind: OwnOrderKind.Open, label: 'Lopend', value: 'lopend' },
    { kind: OwnOrderKind.PickedUp, label: 'Opgehaald', value: 'opgehaald' },
    {
        kind: OwnOrderKind.NotPickedUp,
        label: 'Niet opgehaald',
        value: 'niet-opgehaald',
    },
    {
        kind: OwnOrderKind.Cancelled,
        label: 'Geannuleerd',
        value: 'geannuleerd',
    },
] as const;

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

export function kindWord(kind: OwnOrdersQuestion['kind']): string {
    return KINDS.find((one) => one.kind === kind)?.value ?? '';
}

export function askedOrders(params: SearchParams): OwnOrdersQuestion {
    const { page, search } = OwnOrdersQuestion.shape;
    return {
        kind:
            KINDS.find(({ value }) => value === params[OrdersParameter.Kind])
                ?.kind ?? null,
        page: page.safeParse(params[OrdersParameter.Page]).data ?? 1,
        search: search.safeParse(params[OrdersParameter.Search]).data ?? '',
    };
}

export function lastOrdersPage(total: number): number {
    return Math.max(1, Math.ceil(total / ORDERS_PER_PAGE));
}

export function ordersListAddress({
    kind = null,
    page = 1,
    search = '',
}: Partial<OwnOrdersQuestion>): string {
    const parameters = new URLSearchParams([
        ...(search === '' ? [] : [[OrdersParameter.Search, search]]),
        ...(kind === null ? [] : [[OrdersParameter.Kind, kindWord(kind)]]),
        ...(page === 1 ? [] : [[OrdersParameter.Page, String(page)]]),
    ]).toString();
    const address = accountAddress(AccountSection.Orders);
    return parameters === '' ? address : `${address}?${parameters}`;
}

export function orderChoices(
    perKind: OwnOrders['perKind'],
    { kind: chosen, search }: OwnOrdersQuestion,
): ListChoice[] {
    return [
        {
            isActive: chosen === null,
            isAvailable: true,
            label: 'Alles',
            url: ordersListAddress({ search }),
            value: '',
        },
        ...KINDS.map(({ kind, label, value }) => ({
            isActive: kind === chosen,
            isAvailable: kind === chosen || perKind[kind] > 0,
            label,
            url: ordersListAddress({ kind, search }),
            value,
        })),
    ];
}
