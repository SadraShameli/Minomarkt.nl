import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateOrdersStep } from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { AccountPlace } from '@minomarkt/shared/shapes/sign-in';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { ActorKind, LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readProblem } from '../../lib/problem.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { settleOrderPoints } from '../orders/order-points.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { allowAccountMail } from './allow-mail.ts';
import { writeTarget } from './ask-sign-in-link.ts';
import { readPointsStep } from './claim-orders.ts';
import {
    cleanAddress,
    isUsable,
    underAddressLocks,
} from './email-address.ts';
import { findCustomerId, keepProfile, makeAccount } from './finish-sign-in.ts';
import { makeOneTimeLink } from './one-time-links.ts';
import { findLinkIdentity } from './use-sign-in-link.ts';

export const ENDED_BY_CANCEL: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
];

const OrderWithContact = z.object({
    customer: z.object({ has_account: z.boolean() }).nullish(),
    email: z.string().nullish(),
    shipping_address: z
        .object({
            first_name: z.string().nullish(),
            last_name: z.string().nullish(),
            phone: z.string().nullish(),
        })
        .nullish(),
});

interface AskedAccount {
    readonly email: string;
    readonly firstName: string;
    readonly hasOwner: boolean;
    readonly lastName: string;
    readonly phone: string;
}

interface Judged extends AskedAccount {
    readonly getsLink: boolean;
    readonly isAsked: boolean;
    readonly isNew: boolean;
}

function ordersOf(scope: MedusaContainer): OrdersService {
    return scope.resolve<OrdersService>(ORDERS_MODULE);
}

async function isStillAsked(
    scope: MedusaContainer,
    orderId: Id,
): Promise<boolean> {
    const { received_at, state, wants_account } = await readRecord(
        ordersOf(scope),
        orderId,
    );
    return (
        wants_account && received_at !== null && !ENDED_BY_CANCEL.includes(state)
    );
}

async function readAskedAccount(
    scope: MedusaContainer,
    orderId: Id,
): Promise<AskedAccount> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: [
                'customer.has_account',
                'email',
                'shipping_address.first_name',
                'shipping_address.last_name',
                'shipping_address.phone',
            ],
            filters: { id: orderId },
        });
    const { customer, email, shipping_address } = OrderWithContact.parse(
        data[0],
    );
    return {
        email: cleanAddress(email),
        firstName: shipping_address?.first_name ?? '',
        hasOwner: customer?.has_account ?? false,
        lastName: shipping_address?.last_name ?? '',
        phone: shipping_address?.phone ?? '',
    };
}

const judgeAskedAccount = createStep(
    'judge-asked-account',
    async (orderId: Id, { container }) => {
        const asked = await readAskedAccount(container, orderId);
        const isAsked = await isStillAsked(container, orderId);
        const isNew =
            isAsked &&
            !asked.hasOwner &&
            isUsable(asked.email) &&
            z.email().safeParse(asked.email).success &&
            (await findCustomerId(container, asked.email)) === null;
        const { kinds } = await readSettings(SettingGroup.Messages);
        const judged: Judged = {
            ...asked,
            getsLink: isNew && kinds[MessageKind.SignInLinkCheckout],
            isAsked,
            isNew,
        };
        return new StepResponse(judged);
    },
);

const dropMark = createStep(
    'drop-mark-of-asked-account',
    async (orderId: Id, { container }) => {
        const { id } = await readRecord(ordersOf(container), orderId);
        await ordersOf(container).updateOrderRecords({
            id,
            wants_account: false,
        });
        return new StepResponse(undefined, id);
    },
    async (id, { container }) => {
        if (id) {
            await ordersOf(container).updateOrderRecords({
                id,
                wants_account: true,
            });
        }
    },
);

export const makeAccountFromOrder = createWorkflow(
    'make-account-from-order',
    ({ orderId }: WorkflowData<{ readonly orderId: Id }>) => {
        const judged = withWholeOrder(orderId, () => {
            const found = judgeAskedAccount(orderId);
            when(
                'the-order-asks-for-an-account',
                { found },
                (given) => given.found.isAsked,
            ).then(() => {
                dropMark(orderId);
            });
            when(
                'the-new-account-gets-a-mail',
                { found },
                (given) => given.found.getsLink,
            ).then(() => {
                allowAccountMail(MessageKind.SignInLinkCheckout);
            });
            const newId = when(
                'the-asked-account-is-new',
                { found },
                (given) => given.found.isNew,
            ).then(() => {
                const authIdentityId = findLinkIdentity(found.email);
                const customerId = makeAccount(
                    transform({ authIdentityId, found }, (given) => ({
                        authIdentityId: given.authIdentityId,
                        email: given.found.email,
                        firstName: given.found.firstName,
                        lastName: given.found.lastName,
                        phone: given.found.phone,
                    })),
                );
                keepProfile({
                    customerId,
                    email: found.email,
                    isProven: false,
                });
                updateOrdersStep(
                    transform({ customerId, orderId }, (given) => ({
                        selector: { id: given.orderId },
                        update: { customer_id: given.customerId },
                    })),
                );
                settleOrderPoints(readPointsStep(orderId));
                return customerId;
            });
            when(
                'the-new-account-gets-a-link',
                { found },
                (given) => given.found.getsLink,
            ).then(() => {
                const customerId = transform(
                    { newId },
                    (given): string => given.newId ?? '',
                );
                const link = makeOneTimeLink(
                    transform({ customerId, found }, (given) => ({
                        kind: LinkKind.SignIn,
                        subject: given.customerId,
                        target: writeTarget({
                            email: given.found.email,
                            returnTo: AccountPlace.Dashboard,
                        }),
                    })),
                );
                queueMessage(
                    transform({ customerId, found, link }, (given) => ({
                        key: `account:${MessageKind.SignInLinkCheckout}:${given.link.id}`,
                        kind: MessageKind.SignInLinkCheckout,
                        receiver: given.found.email,
                        subject: {
                            id: given.customerId,
                            type: ActorKind.Customer,
                        },
                        values: {
                            address: given.link.address,
                            expiresAt: given.link.expiresAt,
                        },
                    })),
                );
            });
            return found;
        });
        return new WorkflowResponse(
            transform({ judged }, (given) => given.judged.isNew),
        );
    },
);

export async function giveAskedAccount(
    scope: MedusaContainer,
    orderId: Id,
): Promise<boolean> {
    if (!(await isStillAsked(scope, orderId))) {
        return false;
    }
    const { email } = await readAskedAccount(scope, orderId);
    try {
        const { result } = await underAddressLocks(scope, [email], () =>
            makeAccountFromOrder(scope).run({ input: { orderId } }),
        );
        return result;
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.MailLimit) {
            return false;
        }
        throw error;
    }
}
