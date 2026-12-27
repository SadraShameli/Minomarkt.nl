import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { MovedAddress } from '@minomarkt/shared/shapes/moved-address';
import { cache } from 'react';
import * as z from 'zod';

import { ShopItemKind } from '~/content/fields/shop-items';
import {
    findRedirect,
    makeRedirect,
    switchOffRedirect,
} from '~/content/hooks/moved-addresses';
import {
    cleanAddress,
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/utilities/redirect-values';
import { CacheName } from '~/server/cache-names';
import { recordFrom, type RecordView } from '~/server/content-view';

import { openPayload, readRows } from './read';

const NO_RECORD = { relationTo: null, value: null } as const;

const RedirectRow = z.object({
    from: z.string(),
    madeBy: z.enum(MadeBy),
    to: z.looseObject({
        reference: z
            .object({
                relationTo: z.string(),
                value: z.unknown().optional(),
            })
            .nullish(),
        shopKind: z.enum(ShopItemKind).nullish(),
        type: z.enum(RedirectTarget),
        url: z.string().nullish(),
    }),
    type: z.enum(RedirectPeriod).nullish(),
});

export type RedirectGoal =
    | { readonly address: string; readonly type: 'address' }
    | {
          readonly collection: string | null;
          readonly record: RecordView | null;
          readonly type: 'content';
      }
    | { readonly type: 'gone' }
    | {
          readonly id: Id;
          readonly kind: ShopItemKind;
          readonly type: 'shop';
      };

export interface RedirectView {
    readonly from: string;
    readonly goal: RedirectGoal;
    readonly isTemporary: boolean;
    readonly madeBy: MadeBy;
}

function goalOf({ from, to }: z.output<typeof RedirectRow>): RedirectGoal {
    if (to.type === RedirectTarget.Gone) {
        return { type: 'gone' };
    }
    if (to.type === RedirectTarget.OwnAddress && to.url) {
        return { address: to.url, type: 'address' };
    }
    if (to.type === RedirectTarget.Content) {
        const { relationTo, value } = to.reference ?? NO_RECORD;
        return {
            collection: relationTo,
            record: relationTo === null ? null : recordFrom(relationTo, value),
            type: 'content',
        };
    }
    if (to.type === RedirectTarget.Shop && to.shopKind) {
        const id = to[to.shopKind];
        if (typeof id === 'string') {
            return { id, kind: to.shopKind, type: 'shop' };
        }
    }
    throw new Error(`The redirect from ${from} has no target.`);
}

export const readRedirects = cache(async (): Promise<RedirectView[]> => {
    const rows = await readRows(
        { collection: 'redirects', where: { on: { equals: true } } },
        RedirectRow,
        [CacheName.Redirects],
    );
    return rows.map((row) => ({
        from: row.from,
        goal: goalOf(row),
        isTemporary: row.type === RedirectPeriod.Temporary,
        madeBy: row.madeBy,
    }));
});

export async function redirectToShopItem({
    id,
    kind,
    newPath,
    oldPath,
}: MovedAddress): Promise<void> {
    const door = { payload: await openPayload() };
    const from = cleanAddress(oldPath);
    const now = cleanAddress(newPath);
    await switchOffRedirect(door, now);
    if (from === now) {
        return;
    }
    const to = { [kind]: id, shopKind: kind, type: RedirectTarget.Shop };
    try {
        await makeRedirect(door, from, to);
    } catch (error) {
        if ((await findRedirect(door, from)) === null) {
            throw error;
        }
        await makeRedirect(door, from, to);
    }
}
