import { logger } from '@minomarkt/observability/logger';
import * as z from 'zod';

import type { AddressBook } from './types';

const KEPT_MS = 10_000;
const LEAST_BETWEEN_MS = 1000;
const LONGEST_KEPT_MS = 60_000;

export const StoredAddressBook = z.object({
    live: z.array(z.string()),
    oldNumbers: z.array(z.tuple([z.number(), z.string()])),
    redirects: z.array(z.tuple([z.string(), z.string().nullable()])),
    removed: z.array(z.string()).default([]),
    temporary: z.array(z.string()).default([]),
    welcome: z
        .object({
            address: z.string(),
            days: z.object({
                cartDays: z.number(),
                cartDaysAccount: z.number(),
            }),
        })
        .nullable()
        .default(null),
});

export type StoredAddressBook = z.infer<typeof StoredAddressBook>;

export interface AddressBookKeeper {
    readonly open: () => Promise<AddressBook | null>;
    readonly read: () => AddressBook | null;
    readonly readAgain: () => Promise<AddressBook | null>;
}

export function keepAddressBook(
    ask: (isFirst: boolean) => Promise<unknown>,
): AddressBookKeeper {
    let book: AddressBook | null = null;
    let askedAt = Number.NEGATIVE_INFINITY;
    let takenAt = Number.NEGATIVE_INFINITY;
    let answering: Promise<void> | null = null;

    async function take(): Promise<void> {
        try {
            const stored = StoredAddressBook.parse(await ask(book === null));
            book = {
                live: new Set(stored.live),
                oldNumbers: new Map(stored.oldNumbers),
                redirects: new Map(stored.redirects),
                removed: new Set(stored.removed),
                temporary: new Set(stored.temporary),
                welcome: stored.welcome,
            };
            takenAt = Date.now();
        } catch (error) {
            logger.error(
                `The list of addresses was not renewed: ${error instanceof Error ? error.name : 'unknown'}`,
            );
        }
    }

    function askAfter(waitMs: number): Promise<void> {
        if (answering === null && Date.now() - askedAt >= waitMs) {
            askedAt = Date.now();
            answering = take().finally(() => {
                answering = null;
            });
        }
        return answering ?? Promise.resolve();
    }

    return {
        open: async () => {
            const mustWait = Date.now() - takenAt >= LONGEST_KEPT_MS;
            const renewed = askAfter(mustWait ? LEAST_BETWEEN_MS : KEPT_MS);
            if (mustWait) {
                await renewed;
            }
            return book;
        },
        read: () => {
            void askAfter(book === null ? LEAST_BETWEEN_MS : KEPT_MS);
            return book;
        },
        readAgain: async () => {
            await askAfter(LEAST_BETWEEN_MS);
            return book;
        },
    };
}
