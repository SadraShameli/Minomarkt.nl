import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { dayOf } from '@minomarkt/shared/dates';
import { OrderState } from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';

import { BrevoResult } from '~/lib/brevo/answers';
import {
    type BrevoContact,
    isNewsletterOn,
    openBrevo,
} from '~/lib/brevo/client';
import { idsOf } from '~/lib/ids-of';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { fingerprintOf } from '~/lib/outside-copy';
import { personKeys } from '~/lib/person-key';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrderRecord } from '~/modules/orders/models/order-record';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';

const LISTENER_MINUTES = 10;

interface StoredCustomer {
    readonly email: string | null;
    readonly first_name: string | null;
}

type PickedUp = Pick<
    InferTypeOf<typeof OrderRecord>,
    'order_id' | 'picked_up_at' | 'placed_at'
>;

export interface UpdateContactInput {
    readonly orderId: string;
}

export type UpdatedContact = {
    readonly fingerprint: string | null;
} | null;

function ordersOf(scope: MedusaContainer): OrdersService {
    return scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function readCustomerIds(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    if (orderIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'customer_id'],
            filters: { id: [...orderIds] },
        });
    return new Map(
        data.flatMap(({ customer_id: customerId, id }) =>
            customerId ? [[id, customerId] as const] : [],
        ),
    );
}

async function keepConsenting(
    scope: MedusaContainer,
    customerIds: readonly string[],
): Promise<ReadonlySet<string>> {
    if (customerIds.length === 0) {
        return new Set();
    }
    const profiles = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            {
                customer_id: [...customerIds],
                newsletter_consent: true,
                newsletter_consent_at: { $ne: null },
            },
            { select: ['customer_id'] },
        );
    return new Set(profiles.map((profile) => profile.customer_id));
}

async function readPickedUp(
    scope: MedusaContainer,
    customerId: string,
): Promise<PickedUp[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customerId },
        });
    return ordersOf(scope).listOrderRecords(
        { order_id: idsOf(data), state: OrderState.PickedUp },
        { order: { picked_up_at: 'DESC', order_id: 'DESC' } },
    );
}

function contactFrom(
    email: string,
    firstName: string | null,
    orders: readonly PickedUp[],
): BrevoContact {
    const newest = Math.max(
        ...orders.map(({ placed_at: placedAt }) => placedAt.getTime()),
    );
    return {
        email,
        firstName,
        lastOrderDay: dayOf(new Date(newest)),
        orderCount: orders.length,
    };
}

async function sendContact(contact: BrevoContact): Promise<UpdatedContact> {
    const brevo = await openBrevo();
    if (brevo === null) {
        throw new Error('Brevo has no key or list');
    }
    const { result, status } = await brevo.updateContact(contact);
    if (result !== BrevoResult.Accepted) {
        throw Object.assign(
            new Error('Brevo did not take the contact'),
            status === null ? {} : { status },
        );
    }
    const { firstName, lastOrderDay, orderCount } = contact;
    return {
        fingerprint: fingerprintOf({ firstName, lastOrderDay, orderCount }),
    };
}

async function updateAfterPickup(
    scope: MedusaContainer,
    orderId: string,
): Promise<UpdatedContact> {
    if (!(await isNewsletterOn())) {
        return null;
    }
    const customerId = (await readCustomerIds(scope, [orderId])).get(orderId);
    if (customerId === undefined) {
        return null;
    }
    const [customer]: StoredCustomer[] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { has_account: true, id: customerId },
            { select: ['email', 'first_name'], take: 1 },
        );
    const email = customer?.email?.trim().toLowerCase();
    const { emailKey } = personKeys({ email });
    if (!customer || !email || emailKey === undefined) {
        return null;
    }
    return underSmallLock(scope, SmallLock.newsletter(emailKey), async () => {
        const consenting = await keepConsenting(scope, [customerId]);
        if (!consenting.has(customerId)) {
            return null;
        }
        const orders = await readPickedUp(scope, customerId);
        if (!orders.some((order) => order.order_id === orderId)) {
            return null;
        }
        return orders[0]?.order_id === orderId
            ? sendContact(contactFrom(email, customer.first_name, orders))
            : { fingerprint: null };
    });
}

export async function findPickupsToSend(
    scope: MedusaContainer,
    since: Date,
): Promise<string[]> {
    if (!(await isNewsletterOn())) {
        return [];
    }
    const records = await ordersOf(scope).listOrderRecords(
        {
            picked_up_at: {
                $gte: since,
                $lte: subMinutes(new Date(), LISTENER_MINUTES),
            },
            state: OrderState.PickedUp,
        },
        { select: ['order_id'] },
    );
    const customers = await readCustomerIds(
        scope,
        records.map((record) => record.order_id),
    );
    const consenting = await keepConsenting(scope, [
        ...new Set(customers.values()),
    ]);
    return [...customers].flatMap(([orderId, customerId]) =>
        consenting.has(customerId) ? [orderId] : [],
    );
}

const updateContactStep = createStep(
    { maxRetries: 0, name: 'update-brevo-contact' },
    async ({ orderId }: UpdateContactInput, { container }) =>
        new StepResponse(await updateAfterPickup(container, orderId)),
);

export const updateContact = createWorkflow(
    'update-contact',
    (input: WorkflowData<UpdateContactInput>) =>
        new WorkflowResponse(updateContactStep(input)),
);
