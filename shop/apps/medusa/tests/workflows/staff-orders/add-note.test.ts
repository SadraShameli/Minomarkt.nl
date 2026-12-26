import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import { STAFF_MODULE } from '../../../src/modules/staff/index.ts';
import {
    addNote,
    AddNoteBody,
    type AddNoteInput,
    writeNote,
} from '../../../src/workflows/staff-orders/add-note.ts';

const { log } = vi.hoisted(() => ({ log: vi.fn() }));

vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (entry: unknown) => {
            log(entry);
            return new sdk.StepResponse(undefined);
        }),
    };
});

interface Note {
    readonly id: string;
    readonly order_id: string;
    readonly person: string;
    readonly text: string;
    readonly visible_to_customer: boolean;
}

const INPUT: AddNoteInput = {
    actor: {
        kind: ActorKind.Staff,
        name: 'Sam',
        role: Role.Staff,
        staffId: 'staff_sam',
    },
    channel: Channel.Dashboard,
    key: 'invented-key-1',
    orderId: 'order_invented',
    text: 'Komt met de fiets',
};

const emit = vi.fn(async () => {});
const addLogRow = vi.fn(async () => true);
let notes: Note[];
let scope: MedusaContainer;

beforeEach(() => {
    vi.clearAllMocks();
    notes = [];
    scope = createMedusaContainer();
    scope.register(
        ORDERS_MODULE,
        asValue({
            createOrderNotes: async (note: Note) => {
                notes.push(note);
                return note;
            },
            deleteOrderNotes: async (id: string) => {
                notes = notes.filter((note) => note.id !== id);
            },
            listOrderNotes: async ({ id }: { id: string }) =>
                notes.filter((note) => note.id === id),
            listOrderRecords: async ({
                order_id,
                visible_number,
            }: {
                order_id?: string;
                visible_number?: number;
            }) =>
                order_id === INPUT.orderId || visible_number === 1042
                    ? [{ order_id: INPUT.orderId }]
                    : [],
        }),
    );
    scope.register(STAFF_MODULE, asValue({ addLogRow }));
    scope.register(
        Modules.LOCKING,
        asValue({ acquire: async () => {}, release: async () => true }),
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

describe('add-note', () => {
    it('writes a note that the customer never sees', async () => {
        await addNote(scope).run({ input: INPUT });
        expect(notes).toMatchObject([
            {
                person: 'staff_sam',
                text: 'Komt met de fiets',
                visible_to_customer: false,
            },
        ]);
        expect(emit).toHaveBeenCalledOnce();
    });

    it('writes one note and one event for the same key', async () => {
        await addNote(scope).run({ input: INPUT });
        await addNote(scope).run({ input: INPUT });
        expect(notes).toHaveLength(1);
        expect(emit).toHaveBeenCalledOnce();
        await addNote(scope).run({
            input: { ...INPUT, key: 'invented-key-2' },
        });
        expect(notes).toHaveLength(2);
    });

    it('keeps the text out of the log', async () => {
        await addNote(scope).run({ input: INPUT });
        expect(log).toHaveBeenCalledWith(
            expect.objectContaining({
                details: { noteId: notes[0]?.id },
                subject: INPUT.orderId,
            }),
        );
        expect(JSON.stringify(log.mock.calls)).not.toContain(INPUT.text);
    });

    it('finds the order by the number that staff type', async () => {
        const { orderId, ...note } = INPUT;
        expect(await writeNote(scope, '1042', note)).toBe(orderId);
        expect(notes).toMatchObject([{ order_id: orderId }]);
        expect(log).toHaveBeenCalledWith(
            expect.objectContaining({ subject: orderId }),
        );
    });

    it('refuses and logs a note for an unknown order', async () => {
        const { orderId: _orderId, ...note } = INPUT;
        const error: unknown = await writeNote(scope, '7', note).catch(
            (thrown: unknown) => thrown,
        );
        expect(readProblem(error)?.code).toBe(ProblemCode.NotFound);
        expect(notes).toEqual([]);
        expect(addLogRow).toHaveBeenCalledWith(
            expect.objectContaining({ result: ActionResult.Refused }),
        );
    });
});

describe('the text of a note', () => {
    it.each([
        ['', false],
        ['   ', false],
        ['a', true],
        ['a'.repeat(1000), true],
        ['a'.repeat(1001), false],
    ])('case %#', (text, fits) => {
        expect(
            AddNoteBody.safeParse({ key: INPUT.key, text }).success,
        ).toBe(fits);
    });
});
