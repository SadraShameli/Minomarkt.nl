import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { LimitName } from '@minomarkt/shared/limits';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, Channel, LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { countAttempt } from '../../api/limits/count.ts';
import { withOrderLock } from '../../lib/locks.ts';
import { personKeys } from '../../lib/person-key.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { readCustomerOf } from '../orders/read-order-points.ts';
import { writeTarget } from './ask-sign-in-link.ts';
import { claimOrder } from './claim-orders.ts';
import { cleanAddress, isUsable, underAddressLocks } from './email-address.ts';
import { findCustomerId, keepProfile, makeAccount } from './finish-sign-in.ts';
import { makeOneTimeLink } from './one-time-links.ts';
import { findLinkIdentity } from './use-sign-in-link.ts';

export const OrderAccount = {
    Made: 'made',
    NotNeeded: 'not_needed',
    Waiting: 'waiting',
} as const;

export type OrderAccount = (typeof OrderAccount)[keyof typeof OrderAccount];

export const ENDED_BY_CANCEL: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

const text = z.string().nullish();
const OrderedBy = z.object({
    email: text,
    shipping_address: z
        .object({ first_name: text, last_name: text, phone: text })
        .nullish(),
});

interface AccountOfOrder {
    readonly email: string;
    readonly emailKey: string | null;
    readonly firstName: string;
    readonly lastName: string;
    readonly orderId: string;
    readonly phone: string;
}

function ordersOf(scope: MedusaContainer): OrdersService {
    return scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function setMark(
    scope: MedusaContainer,
    orderId: string,
    wantsAccount: boolean,
): Promise<void> {
    const orders = ordersOf(scope);
    const { id } = await readRecord(orders, orderId);
    await orders.updateOrderRecords({ id, wants_account: wantsAccount });
}

const takeMarkAway = createStep(
    'take-account-mark-away',
    async (orderId: string, { container }) => {
        await setMark(container, orderId, false);
        return new StepResponse(undefined, orderId);
    },
    async (orderId, { container }) => {
        if (orderId) {
            await setMark(container, orderId, true);
        }
    },
);

const makeFromOrder = createWorkflow(
    'make-account-from-order',
    (input: WorkflowData<AccountOfOrder>) => {
        const authIdentityId = findLinkIdentity(input.email);
        const customerId = withOrderLock(input.orderId, () => {
            const madeId = makeAccount(
                transform({ authIdentityId, input }, (given) => ({
                    authIdentityId: given.authIdentityId,
                    email: given.input.email,
                    firstName: given.input.firstName,
                    lastName: given.input.lastName,
                    phone: given.input.phone,
                })),
            );
            keepProfile({
                customerId: madeId,
                email: input.email,
                isProven: false,
            });
            claimOrder.runAsStep({
                input: transform({ input, madeId }, (given) => ({
                    actor: { kind: ActorKind.System },
                    channel: Channel.Site,
                    customerId: given.madeId,
                    emailKey: given.input.emailKey,
                    key: `account-from-order:${given.input.orderId}`,
                    orderId: given.input.orderId,
                })),
            });
            takeMarkAway(input.orderId);
            return madeId;
        });
        const link = makeOneTimeLink(
            transform({ customerId, input }, (given) => ({
                kind: LinkKind.SignIn,
                subject: given.customerId,
                target: writeTarget({
                    email: given.input.email,
                    returnTo: AccountPlace.Dashboard,
                }),
            })),
        );
        queueMessage(
            transform({ customerId, link }, (given) => ({
                key: `account:${MessageKind.SignInLinkCheckout}:${given.link.id}`,
                kind: MessageKind.SignInLinkCheckout,
                subject: { id: given.customerId, type: ActorKind.Customer },
                values: {
                    address: given.link.address,
                    expiresAt: given.link.expiresAt,
                },
            })),
        );
        return new WorkflowResponse(customerId);
    },
);

async function mayMail(): Promise<boolean> {
    const { kinds } = await readSettings(SettingGroup.Messages);
    return (
        !kinds[MessageKind.SignInLinkCheckout] ||
        (await countAttempt(LimitName.AccountMailTotal)).allowed
    );
}

async function readOrderedBy(
    scope: MedusaContainer,
    orderId: string,
): Promise<AccountOfOrder> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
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
    const order = OrderedBy.parse(data[0]);
    const { emailKey } = personKeys({ email: order.email });
    return {
        email: cleanAddress(order.email),
        emailKey: emailKey ?? null,
        firstName: order.shipping_address?.first_name ?? '',
        lastName: order.shipping_address?.last_name ?? '',
        orderId,
        phone: order.shipping_address?.phone ?? '',
    };
}

async function wantsAccount(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const { received_at, state, wants_account } = await readRecord(
        ordersOf(scope),
        orderId,
    );
    return (
        wants_account && received_at !== null && !ENDED_BY_CANCEL.includes(state)
    );
}

export async function makeAccountFromOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderAccount> {
    if (!(await wantsAccount(scope, orderId))) {
        return OrderAccount.NotNeeded;
    }
    const orderedBy = await readOrderedBy(scope, orderId);
    const { email } = orderedBy;
    return underAddressLocks(scope, [email], async () => {
        if (!(await wantsAccount(scope, orderId))) {
            return OrderAccount.NotNeeded;
        }
        if (
            !isUsable(email) ||
            (await readCustomerOf(scope, orderId)) !== null ||
            (await findCustomerId(scope, email)) !== null
        ) {
            await setMark(scope, orderId, false);
            return OrderAccount.NotNeeded;
        }
        if (!(await mayMail())) {
            return OrderAccount.Waiting;
        }
        await makeFromOrder(scope).run({ input: orderedBy });
        return OrderAccount.Made;
    });
}
