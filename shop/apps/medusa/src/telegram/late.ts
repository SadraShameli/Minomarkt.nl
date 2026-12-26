import { Notice } from '@minomarkt/emails/chat/texts';
import type { MiddlewareFn } from 'grammy';
import type { Update } from 'grammy/types';

import { textScreen } from './answer.ts';
import type { ShopContext } from './context.ts';
import { deliver } from './deliver.ts';

const LONGEST_WAIT_IN_MS = 10 * 60_000;

const arrivals = new WeakMap<Update, Date>();

export function noteArrival(update: Update, receivedAt: Date): void {
    arrivals.set(update, receivedAt);
}

export function isLate(receivedAt: Date): boolean {
    return Date.now() - receivedAt.getTime() > LONGEST_WAIT_IN_MS;
}

export const refuseLate: MiddlewareFn<ShopContext> = async (
    context,
    next,
) => {
    const receivedAt = arrivals.get(context.update);
    if (receivedAt !== undefined && isLate(receivedAt)) {
        await deliver(context, textScreen(Notice.TooLate));
        return;
    }
    await next();
};
