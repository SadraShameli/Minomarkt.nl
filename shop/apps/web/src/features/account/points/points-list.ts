import {
    type OwnPoints,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import { PointsKind } from '@minomarkt/shared/values/order';

import type { ListChoice } from '~/components/page/list-bar';
import {
    accountAddress,
    AccountSection,
} from '~/features/account/frame/sections';

export const PointsParameter = { Kind: 'soort', Page: 'pagina' } as const;

const ENTRIES_PER_PAGE = 10;

const KINDS = [
    { kind: null, label: 'Alles', value: '' },
    { kind: PointsKind.Earned, label: 'Gespaard', value: 'gespaard' },
    { kind: PointsKind.Redeemed, label: 'Ingewisseld', value: 'ingewisseld' },
] as const;

type SearchParams = Readonly<Record<string, string | string[] | undefined>>;

export function askedPoints(params: SearchParams): PointsQuestion {
    const kind = KINDS.find(
        ({ value }) => value === params[PointsParameter.Kind],
    );
    const page = PointsQuestion.shape.page.safeParse(
        params[PointsParameter.Page],
    );
    return { kind: kind?.kind ?? null, page: page.data ?? 1 };
}

export function lastPage(total: OwnPoints['total']): number {
    return Math.max(1, Math.ceil(total / ENTRIES_PER_PAGE));
}

export function pointsListAddress({ kind, page }: PointsQuestion): string {
    const value = KINDS.find((entry) => entry.kind === kind)?.value ?? '';
    const parameters = new URLSearchParams([
        ...(value === '' ? [] : [[PointsParameter.Kind, value]]),
        ...(page === 1 ? [] : [[PointsParameter.Page, String(page)]]),
    ]).toString();
    const address = accountAddress(AccountSection.Points);
    return parameters === '' ? address : `${address}?${parameters}`;
}

export function pointsChoices(chosen: PointsQuestion['kind']): ListChoice[] {
    return KINDS.map(({ kind, label, value }) => ({
        isActive: kind === chosen,
        isAvailable: true,
        label,
        url: pointsListAddress({ kind, page: 1 }),
        value,
    }));
}
