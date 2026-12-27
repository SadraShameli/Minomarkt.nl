import type { MedusaContainer } from '@medusajs/framework/types';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { addDays } from 'date-fns';

import {
    fingerprintOf,
    isSent,
    type OutsideCopyRow,
    readOutsideCopy,
    type SentCopy,
} from '~/lib/outside-copy';

import {
    deleteProduct,
    insertProduct,
    InsertResult,
    type Merchant,
} from './merchant-center.ts';
import { type DishesForGoogle, readOfferId } from './read-products.ts';

const DAYS_AT_GOOGLE = 25;

export const MERCHANT = OutsideCopyService.Merchant;

export function isRemoved({
    error,
    fingerprint,
}: Pick<OutsideCopyRow, 'error' | 'fingerprint'>): boolean {
    return fingerprint === null && error === null;
}

async function takeAway(
    scope: MedusaContainer,
    merchant: Merchant,
    dishId: string,
): Promise<SentCopy | null> {
    const row = await readOutsideCopy(scope, {
        service: MERCHANT,
        subject: dishId,
    });
    if (row === null || isRemoved(row)) {
        return null;
    }
    await deleteProduct(merchant, await readOfferId(scope, dishId));
    return { fingerprint: null };
}

export async function syncProduct(
    scope: MedusaContainer,
    merchant: Merchant,
    dishId: string,
    { dishes, readAt }: DishesForGoogle,
): Promise<SentCopy | null> {
    const dish = dishes.get(dishId);
    if (!dish) {
        return takeAway(scope, merchant, dishId);
    }
    const product = dish.build();
    const fingerprint = fingerprintOf(product);
    const copy = { fingerprint, service: MERCHANT, subject: dishId };
    if (await isSent(scope, copy)) {
        return null;
    }
    const result = await insertProduct(scope, merchant, product, readAt);
    return result === InsertResult.Taken
        ? { againAt: addDays(new Date(), DAYS_AT_GOOGLE), fingerprint }
        : null;
}
