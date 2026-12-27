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

import { InsertResult } from './merchant-center.ts';
import type { DishesForGoogle } from './read-products.ts';
import { removeProduct } from './remove-product.ts';
import { sendProduct } from './send-product.ts';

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
    dishId: string,
): Promise<SentCopy | null> {
    const row = await readOutsideCopy(scope, {
        service: MERCHANT,
        subject: dishId,
    });
    if (row === null || isRemoved(row)) {
        return null;
    }
    const { result: isDone } = await removeProduct(scope).run({
        input: { dishId },
    });
    return isDone ? { fingerprint: null } : null;
}

export async function syncProduct(
    scope: MedusaContainer,
    dishId: string,
    { dishes, readAt }: DishesForGoogle,
): Promise<SentCopy | null> {
    const dish = dishes.get(dishId);
    if (!dish) {
        return takeAway(scope, dishId);
    }
    const product = dish.build();
    const fingerprint = fingerprintOf(product);
    const copy = { fingerprint, service: MERCHANT, subject: dishId };
    if (await isSent(scope, copy)) {
        return null;
    }
    const { result } = await sendProduct(scope).run({
        input: { product, readAt: readAt.toISOString() },
    });
    return result === InsertResult.Taken
        ? { againAt: addDays(new Date(), DAYS_AT_GOOGLE), fingerprint }
        : null;
}
