import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { RefusalKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { PEOPLE_MODULE } from '../../../src/modules/people/index.ts';
import { refuseMessages } from '../../../src/workflows/review-requests/refuse-messages.ts';

interface Row {
    readonly [name: string]: unknown;
    readonly id: string;
}

const LINK = { key: 'invented-key', kind: RefusalKind.Review } as const;

const emit = vi.fn(async () => {});
let emailKey: string | null;
let noteFails: boolean;
let notes: Row[];
let refusals: Row[];
let scope: MedusaContainer;

function stop(input: { key: string; kind: 'reminder' | 'review' } = LINK) {
    return refuseMessages(scope).run({ input });
}

beforeEach(() => {
    vi.clearAllMocks();
    emailKey = 'email-key';
    noteFails = false;
    notes = [];
    refusals = [];
    scope = createMedusaContainer();
    scope.register(
        ORDERS_MODULE,
        asValue({
            createOrderNotes: async (note: object) => {
                if (noteFails) {
                    throw new Error('invented fault');
                }
                const row = { ...note, id: `note_${notes.length}` };
                notes.push(row);
                return row;
            },
            deleteOrderNotes: async (id: string) => {
                notes = notes.filter((note) => note.id !== id);
            },
            listOrderRecords: async ({ access_key: key }: Row) =>
                key === LINK.key
                    ? [{ email_key: emailKey, order_id: 'order_invented' }]
                    : [],
        }),
    );
    scope.register(
        PEOPLE_MODULE,
        asValue({
            createMessageRefusals: async (refusal: object) => {
                const row = { ...refusal, id: `refusal_${refusals.length}` };
                refusals.push(row);
                return row;
            },
            deleteMessageRefusals: async (id: string) => {
                refusals = refusals.filter((refusal) => refusal.id !== id);
            },
            listMessageRefusals: async (filters: Row) =>
                refusals.filter(
                    (row) =>
                        row.kind === filters.kind &&
                        row.email_key === filters.email_key,
                ),
        }),
    );
    scope.register(
        Modules.LOCKING,
        asValue({
            execute: async (_key: string, work: () => Promise<unknown>) =>
                work(),
        }),
    );
    scope.register(
        Modules.EVENT_BUS,
        asValue({
            clearGroupedEvents: async () => {},
            emit,
            releaseGroupedEvents: async () => {},
        }),
    );
});

describe('the stop link', () => {
    it('stops for the address and leaves a note at the order', async () => {
        await stop();
        expect(refusals).toEqual([
            expect.objectContaining({
                email_key: 'email-key',
                kind: RefusalKind.Review,
                stop_key: LINK.key,
            }),
        ]);
        expect(notes).toEqual([
            expect.objectContaining({
                order_id: 'order_invented',
                text: 'Klant heeft zich afgemeld voor beoordelingsverzoeken.',
            }),
        ]);
    });

    it('says the same the second time and writes nothing', async () => {
        await stop();
        await stop();
        expect(refusals).toHaveLength(1);
        expect(notes).toHaveLength(1);
        expect(emit).toHaveBeenCalledOnce();
    });

    it('stops one kind of message, not the other', async () => {
        await stop();
        await stop({ ...LINK, kind: RefusalKind.Reminder });
        expect(refusals.map(({ kind }) => kind)).toEqual([
            RefusalKind.Review,
            RefusalKind.Reminder,
        ]);
    });

    it.each([
        ['an unknown key', { ...LINK, key: 'other-key' }, 'email-key'],
        ['an order without an address', LINK, null],
    ])('does not know %s', async (_name, input, key) => {
        emailKey = key;
        const error: unknown = await stop(input).catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
        expect(refusals).toEqual([]);
    });

    it('keeps no refusal without its note', async () => {
        noteFails = true;
        await expect(stop()).rejects.toThrow();
        expect(refusals).toEqual([]);
    });
});
