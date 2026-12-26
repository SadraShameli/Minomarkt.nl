import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createMedusaContainer,
    Modules,
} from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActorKind, Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import { ORDERS_MODULE } from '../../../src/modules/orders/index.ts';
import {
    addNote,
    AddNoteBody,
    type AddNoteInput,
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
            listOrderRecords: async ({ order_id }: { order_id: string }) =>
                order_id === INPUT.orderId ? [{ order_id }] : [],
        }),
    );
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

    it('refuses a note for an order that does not exist', async () => {
        const { errors } = await addNote(scope).run({
            input: { ...INPUT, orderId: 'order_unknown' },
            throwOnError: false,
        });
        expect(readProblem(errors[0]?.error)?.code).toBe(ProblemCode.NotFound);
        expect(notes).toEqual([]);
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
