import { createHash } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ActionKey, type Id } from '@minomarkt/shared/shapes/basics';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { allInOrder } from '~/lib/do-each';
import { withOrderLock } from '~/lib/locks';
import { readProblem } from '~/lib/problem';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { type StaffActor, writeRefused } from '~/modules/staff/access/log';
import { logAction } from '~/workflows/access/log-action';

import { findRecord } from './read/find-record';

const NOTE_PREFIX = 'ordnote_';
const ID_LENGTH = 32;

const NoteText = z.string().trim().min(1).max(LONGEST_NOTE);

export const AddNoteBody = z.strictObject({
    key: ActionKey,
    text: NoteText,
});
export type AddNoteBody = z.infer<typeof AddNoteBody>;

export interface AddNoteInput extends AddNoteBody {
    readonly actor: StaffActor;
    readonly channel: Channel;
    readonly orderId: Id;
}

export function noteIdOf(orderId: string, key: string): string {
    const hash = createHash('sha256')
        .update(JSON.stringify([orderId, key]))
        .digest('hex');
    return `${NOTE_PREFIX}${hash.slice(0, ID_LENGTH)}`;
}

const saveNote = createStep(
    'save-staff-note',
    async ({ actor, key, orderId, text }: AddNoteInput, { container }) => {
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const id = noteIdOf(orderId, key);
        const [, [known]] = await allInOrder([
            readRecord(orders, orderId),
            orders.listOrderNotes({ id }, { take: 1 }),
        ]);
        if (known) {
            return new StepResponse({ id, isNew: false }, null);
        }
        await orders.createOrderNotes({
            id,
            order_id: orderId,
            text: NoteText.parse(text),
            person: actor.staffId,
            from_customer: false,
            visible_to_customer: false,
        });
        return new StepResponse({ id, isNew: true }, id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .deleteOrderNotes(id);
        }
    },
);

export const addNote = createWorkflow(
    'add-note',
    (input: WorkflowData<AddNoteInput>) => {
        const note = withOrderLock(input.orderId, () => {
            const saved = saveNote(input);
            logAction(
                transform({ input, saved }, (given) => ({
                    action: StaffAction.OrderNote,
                    channel: given.input.channel,
                    details: { noteId: given.saved.id },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                })),
            );
            return saved;
        });
        when('note-is-new', { note }, (given) => given.note.isNew).then(() => {
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: { orderId: input.orderId },
            });
        });
        return new WorkflowResponse(note);
    },
);

export async function writeNote(
    scope: MedusaContainer,
    idOrNumber: string,
    note: Omit<AddNoteInput, 'orderId'>,
): Promise<string> {
    try {
        const { order_id: orderId } = await findRecord(scope, idOrNumber);
        await addNote(scope).run({ input: { ...note, orderId } });
        return orderId;
    } catch (error) {
        const problem = readProblem(error)?.code;
        if (problem === ProblemCode.NotFound) {
            await writeRefused(scope, note.actor, {
                action: StaffAction.OrderNote,
                channel: note.channel,
                details: { problem },
                subject: null,
            });
        }
        throw error;
    }
}
