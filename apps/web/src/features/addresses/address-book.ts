import { logger } from '@minomarkt/observability/logger';
import { Locale } from '@minomarkt/shared/values/locale';
import * as z from 'zod';

import { LONGEST_KEPT_MS } from '~/lib/longest-kept';

import type { AddressBook } from './types';

const KEPT_MS = 10_000;
const LEAST_BETWEEN_MS = 1000;

export const StoredAddressBook = z.object({
    former: z.array(z.tuple([z.string(), z.string()])).default([]),
    live: z.array(z.string()),
    local: z
        .array(
            z.tuple([z.string(), z.partialRecord(z.enum(Locale), z.string())]),
        )
        .default([]),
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
    let askedAt = -Infinity;
    let takenAt = -Infinity;
    let answering: Promise<void> | null = null;

    async function take(): Promise<void> {
        try {
            const stored = StoredAddressBook.parse(await ask(book === null));
            book = {
                dutch: new Map([
                    ...stored.former,
                    ...stored.local.flatMap(([dutch, paths]) =>
                        Object.values(paths).map(
                            (path) => [path, dutch] as const,
                        ),
                    ),
                ]),
                live: new Set(stored.live),
                local: new Map(stored.local),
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
