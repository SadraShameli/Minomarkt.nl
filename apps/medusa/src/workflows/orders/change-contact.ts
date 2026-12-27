import type {
    MedusaContainer,
    UpdateOrderDTO,
} from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep, updateOrderWorkflow } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { cleanPhone } from '@minomarkt/shared/phone';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ChangeContactInput } from '@minomarkt/shared/shapes/order';
import type { ContactInput } from '@minomarkt/shared/shapes/people';
import { OrderState } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { readLastChange, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { logAction } from '../access/log-action.ts';
import { idOfActor, readStateOfNow } from '../place/change-state.ts';
import { orRefuse } from './staff-step.ts';
import { withWholeOrder } from './whole-order.ts';

type NewContact = Pick<ChangeContactInput, 'contact' | 'orderId'>;

interface KeysOfRow {
    readonly email_key: string | null;
    readonly id: string;
    readonly phone_key: string | null;
}

interface KeysBefore {
    readonly record: KeysOfRow;
    readonly uses: readonly KeysOfRow[];
}

const StoredContact = z.object({
    email: z.string().nullable(),
    shipping_address: z.object({
        first_name: z.string().nullable(),
        last_name: z.string().nullable(),
        phone: z.string().nullable(),
    }),
});

async function readContact(
    scope: MedusaContainer,
    orderId: string,
): Promise<ContactInput> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: [
                'email',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
            ],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const { email, shipping_address: address } = StoredContact.parse(data[0]);
    return {
        firstName: address.first_name ?? '',
        lastName: address.last_name ?? '',
        phone: address.phone ?? '',
        email,
    };
}

function changedFields(before: ContactInput, after: ContactInput): string[] {
    const fields = ['firstName', 'lastName', 'phone', 'email'] as const;
    return fields.filter((field) => before[field] !== after[field]);
}

const planContact = createStep(
    'plan-contact',
    async ({ contact, orderId }: NewContact, { container }) => {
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
        return new StepResponse({
            fields,
            removesEmail: contact.email === null && fields.includes('email'),
        });
    },
);

async function writeKeys(
    scope: MedusaContainer,
    { record, uses }: KeysBefore,
): Promise<void> {
    await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .updateCouponUses([...uses]);
    await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .updateOrderRecords(record);
}

function keysOf({ email_key, id, phone_key }: KeysOfRow): KeysOfRow {
    return { email_key, id, phone_key };
}

const savePersonKeys = createStep(
    'save-person-keys-of-order',
    async ({ contact, orderId }: NewContact, { container }) => {
        const [record, uses] = await Promise.all([
            readRecord(
                container.resolve<OrdersService>(ORDERS_MODULE),
                orderId,
            ),
            container
                .resolve<CouponsService>(COUPONS_MODULE)
                .listCouponUses({ order_id: orderId }),
        ]);
        const before: KeysBefore = {
            record: keysOf(record),
            uses: uses.map(keysOf),
        };
        const { emailKey, phoneKey } = personKeys(contact);
        const keys = {
            email_key: emailKey ?? null,
            phone_key: phoneKey ?? null,
        };
        try {
            await writeKeys(container, {
                record: { ...keys, id: record.id },
                uses: uses.map(({ id }) => ({ ...keys, id })),
            });
        } catch (error) {
            await writeKeys(container, before);
            throw error;
        }
        return new StepResponse(undefined, before);
    },
    async (before, { container }) => {
        if (before) {
            await writeKeys(container, before);
        }
    },
);

function withEmail(email: string | null): UpdateOrderDTO {
    return { email } as UpdateOrderDTO;
}

const removeEmail = createStep(
    'remove-email-of-order',
    async ({ orderId }: { orderId: string }, { container }) => {
        const { email } = await readContact(container, orderId);
        await container
            .resolve(Modules.ORDER)
            .updateOrders({ id: orderId }, withEmail(null));
        return new StepResponse(undefined, { email, orderId });
    },
    async (before, { container }) => {
        if (before) {
            await container
                .resolve(Modules.ORDER)
                .updateOrders({ id: before.orderId }, withEmail(before.email));
        }
    },
);

const saveContact = createWorkflow(
    'change-contact',
    (input: WorkflowData<ChangeContactInput>) => {
        const { contact, orderId } = input;
        const fields = withWholeOrder(orderId, () => {
            const plan = planContact({ contact, orderId });
            savePersonKeys({ contact, orderId });
            logAction(
                transform({ input, plan }, (given) => ({
                    action: StaffAction.OrderChange,
                    channel: given.input.channel,
                    details: {
                        changed: given.plan.fields.length > 0,
                        fields: given.plan.fields,
                    },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                })),
            );
            when(
                'email-is-removed',
                { plan },
                (given) => given.plan.removesEmail,
            ).then(() => {
                removeEmail({ orderId });
            });
            when(
                'contact-is-different',
                { plan },
                (given) => given.plan.fields.length > 0,
            ).then(() => {
                updateOrderWorkflow.runAsStep({
                    input: transform({ input }, ({ input: given }) => ({
                        id: given.orderId,
                        user_id: idOfActor(given.actor) ?? '',
                        email: given.contact.email ?? undefined,
                        shipping_address: {
                            first_name: given.contact.firstName,
                            last_name: given.contact.lastName,
                            phone: given.contact.phone,
                        },
                    })),
                });
                emitEventStep({
                    eventName: ShopEvent.OrderChanged,
                    data: { orderId },
                });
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
