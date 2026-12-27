import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateOrderWorkflow } from '@medusajs/medusa/core-flows';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChangeContactInput } from '@minomarkt/shared/shapes/order';
import type { ContactInput } from '@minomarkt/shared/shapes/people';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '~/lib/problem';
import { readLastChange, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { logAction } from '../access/log-action.ts';
import { idOfActor, readStateOfNow } from '../place/change-state.ts';
import {
    followContact,
    notesWithChange,
    readContact,
    readContactChange,
    type StoredContactChange,
} from './follow-contact.ts';
import { orRefuse } from './staff-step.ts';
import { withWholeOrder } from './whole-order.ts';

function changedFields(before: ContactInput, after: ContactInput): string[] {
    const fields = ['firstName', 'lastName', 'phone', 'email'] as const;
    return fields.filter((field) => before[field] !== after[field]);
}

const planContact = createStep(
    'plan-contact',
    async (
        { actor, channel, contact, orderId }: ChangeContactInput,
        { container },
    ) => {
        if (cleanPhone(contact.phone) === null) {
            throwProblem(ProblemCode.InvalidPhone, {});
        }
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { state } = await readRecord(orders, orderId);
        if (state === OrderState.Cancelled) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    state,
                    await readLastChange(orders, orderId),
                ),
            );
        }
        const fields = changedFields(
            await readContact(container, orderId),
            contact,
        );
        const change: StoredContactChange = {
            at: new Date().toISOString(),
            channel,
            fields,
            id: generateEntityId(undefined, 'contact'),
            person: idOfActor(actor),
            removesEmail: contact.email === null && fields.includes('email'),
        };
        return new StepResponse(
            {
                fields,
                metadata: await notesWithChange(container, orderId, change),
            },
            { change: await readContactChange(container, orderId), orderId },
        );
    },
    async (before, { container }) => {
        if (before) {
            await container.resolve(Modules.ORDER).updateOrders(before.orderId, {
                metadata: { contact_change: before.change ?? '' },
            });
        }
    },
);

const saveContact = createWorkflow(
    'change-contact',
    (input: WorkflowData<ChangeContactInput>) => {
        const fields = withWholeOrder(input.orderId, () => {
            const plan = planContact(input);
            when(
                'contact-is-different',
                { plan },
                (given) => given.plan.fields.length > 0,
            ).then(() => {
                updateOrderWorkflow.runAsStep({
                    input: transform({ input, plan }, (given) => {
                        const { actor, contact, orderId } = given.input;
                        return {
                            id: orderId,
                            user_id: idOfActor(actor) ?? '',
                            email: contact.email ?? undefined,
                            metadata: given.plan.metadata,
                            shipping_address: {
                                first_name: contact.firstName,
                                last_name: contact.lastName,
                                phone: contact.phone,
                            },
                        };
                    }),
                });
                followContact.runAsStep({ input: { orderId: input.orderId } });
            });
            when(
                'contact-is-the-same',
                { plan },
                (given) => given.plan.fields.length === 0,
            ).then(() => {
                logAction(
                    transform({ input }, ({ input: given }) => ({
                        action: StaffAction.OrderChange,
                        channel: given.channel,
                        details: { changed: false, fields: [] },
                        key: given.key,
                        person: given.actor,
                        result: ActionResult.Done,
                        subject: given.orderId,
                    })),
                );
            });
            return plan.fields;
        });
        return new WorkflowResponse(fields);
    },
);

export async function changeContact(
    scope: MedusaContainer,
    input: ChangeContactInput,
): Promise<string[]> {
    const { result } = await orRefuse(
        scope,
        {
            action: StaffAction.OrderChange,
            actor: input.actor,
            channel: input.channel,
            subject: input.orderId,
        },
        () => saveContact(scope).run({ input }),
    );
    return result;
}
