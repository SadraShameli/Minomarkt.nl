import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RefusalInput } from '@minomarkt/shared/shapes/refusals';
import { RefusalKind } from '@minomarkt/shared/values/people';

import { SmallLock, underSmallLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import type { OrderRow } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';

export type RefuseMessagesInput = Extract<RefusalInput, { key: string }>;

const NOTES = {
    [RefusalKind.Review]:
        'Klant heeft zich afgemeld voor beoordelingsverzoeken.',
    [RefusalKind.Reminder]:
        'Klant heeft zich afgemeld voor afhaalherinneringen.',
} as const satisfies Readonly<Record<RefuseMessagesInput['kind'], string>>;

interface SavedRefusal {
    readonly noteId: string | null;
    readonly refusalId: string;
}

async function findOrder(
    scope: MedusaContainer,
    key: string,
): Promise<OrderRow & { email_key: string }> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ access_key: key }, { take: 1 });
    return record && record.email_key !== null
        ? { ...record, email_key: record.email_key }
        : throwProblem(ProblemCode.NotFound, {});
}

async function forgetRefusal(
    scope: MedusaContainer,
    { noteId, refusalId }: SavedRefusal,
): Promise<void> {
    if (noteId !== null) {
        await scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .deleteOrderNotes(noteId);
    }
    await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .deleteMessageRefusals(refusalId);
}

async function saveRefusal(
    scope: MedusaContainer,
    { key, kind }: RefuseMessagesInput,
    { email_key: emailKey, order_id: orderId }: OrderRow,
): Promise<SavedRefusal | null> {
    const people = scope.resolve<PeopleService>(PEOPLE_MODULE);
    const [known] = await people.listMessageRefusals(
        { email_key: emailKey, kind },
        { take: 1 },
    );
    if (known) {
        return null;
    }
    const { id: refusalId } = await people.createMessageRefusals({
        email_key: emailKey,
        kind,
        stop_key: key,
        time: new Date(),
    });
    try {
        const { id: noteId } = await scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderNotes({ order_id: orderId, text: NOTES[kind] });
        return { noteId, refusalId };
    } catch (error) {
        await forgetRefusal(scope, { noteId: null, refusalId });
        throw error;
    }
}

const refuseStep = createStep(
    'save-message-refusal',
    async (input: RefuseMessagesInput, { container }) => {
        const order = await findOrder(container, input.key);
        const saved = await underSmallLock(
            container,
            SmallLock.address(order.email_key),
            () => saveRefusal(container, input, order),
        );
        return new StepResponse(
            { isNew: saved !== null, orderId: order.order_id },
            saved,
        );
    },
    async (saved, { container }) => {
        if (saved) {
            await forgetRefusal(container, saved);
        }
    },
);

export const refuseMessages = createWorkflow(
    'refuse-messages',
    (input: WorkflowData<RefuseMessagesInput>) => {
        const refused = refuseStep(input);
        when(
            'refusal-is-new',
            { refused },
            (given) => given.refused.isNew,
        ).then(() => {
            emitEventStep({
                data: { orderId: refused.orderId },
                eventName: ShopEvent.OrderChanged,
            });
        });
        return new WorkflowResponse(refused);
    },
);
