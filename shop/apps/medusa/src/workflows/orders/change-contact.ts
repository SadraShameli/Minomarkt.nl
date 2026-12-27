import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId } from '@medusajs/framework/utils';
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
import { ActorKind, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '~/lib/problem';
import {
    readLastChange,
    readRecord,
} from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { writeRefused } from '~/modules/staff/access/log';
import { logAction } from '../access/log-action.ts';
import { idOfActor, readStateOfNow } from '../place/change-state.ts';
import {
    followContact,
    notesWithChange,
    readContact,
    type StoredContactChange,
} from './follow-contact.ts';
import { withWholeOrder } from './whole-order.ts';

function changedFields(
    before: ContactInput,
    after: ContactInput,
): string[] {
    const fields = ['firstName', 'lastName', 'phone', 'email'] as const;
    return fields.filter((field) => before[field] !== after[field]);
}

const planContact = createStep(
    'plan-contact',
    async (
        { actor, channel, contact, orderId }: ChangeContactInput,
        { container },
    ) => {
        if (actor.kind !== ActorKind.Staff || actor.role !== Role.Owner) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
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
        return new StepResponse({
            fields,
            metadata: await notesWithChange(container, orderId, change),
        });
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
    try {
        const { result } = await saveContact(scope).run({ input });
        return result;
    } catch (error) {
        const problem = readProblem(error);
        if (problem) {
            await writeRefused(scope, input.actor, {
                action: StaffAction.OrderChange,
                channel: input.channel,
                details: { problem: problem.code },
                subject: input.orderId,
            });
        }
        throw error;
    }
}
