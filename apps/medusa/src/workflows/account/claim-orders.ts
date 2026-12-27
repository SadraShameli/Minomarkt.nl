import type { MedusaContainer } from '@medusajs/framework/types';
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
import { updateOrdersStep } from '@medusajs/medusa/core-flows';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ClaimedOrders } from '@minomarkt/shared/shapes/account';
import type { ActionKey } from '@minomarkt/shared/shapes/basics';
import type { ActorInput } from '@minomarkt/shared/shapes/staff';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import {
    ActorKind,
    Channel,
    LinkKind,
    Role,
} from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { POINTS_MODULE } from '~/modules/points/index';
import { PointsCause, type PointsService } from '~/modules/points/service';

import { logAction } from '../access/log-action.ts';
import { queueMessage } from '../messages/queue-message.ts';
import {
    readPosition,
    readTarget,
    settleOrderPoints,
} from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { allowAccountMail } from './allow-mail.ts';
import { isConfirmed } from './email-address.ts';
import { makeOneTimeLink } from './one-time-links.ts';

const OrdersWithCustomer = z.array(
    z.object({
        customer: z.object({ has_account: z.boolean().nullish() }).nullish(),
        customer_id: z.string().nullish(),
        id: z.string(),
    }),
);

const ANSWER_KEPT_SECONDS = 60 * 60;

export interface OrderClaim {
    readonly customerId: string;
    readonly emailKey: string | null;
    readonly orderId: string;
}

export type ClaimOrderInput = ActorInput & OrderClaim;

export interface PointsOfClaim {
    readonly pendingPoints: number;
    readonly points: number;
}

interface ClaimLinkInput {
    readonly customerId: string;
    readonly email: string;
    readonly firstName: string;
}

const NO_POINTS: PointsOfClaim = { pendingPoints: 0, points: 0 };

async function isStillGuestOrder(
    scope: MedusaContainer,
    { customerId, emailKey, orderId }: OrderClaim,
): Promise<boolean> {
    const [{ data }, [account]] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'order',
            fields: ['id', 'customer_id', 'customer.has_account'],
            filters: { id: orderId },
        }),
        scope
            .resolve(Modules.CUSTOMER)
            .listCustomers(
                { has_account: true, id: customerId },
                { select: ['id'], take: 1 },
            ),
    ]);
    const [order] = OrdersWithCustomer.parse(data);
    if (!order || !account) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    if (order.customer_id === customerId) {
        return false;
    }
    if (order.customer?.has_account) {
        return throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
    if (emailKey !== null) {
        const record = await readRecord(
            scope.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        if (record.email_key !== emailKey) {
            return throwProblem(ProblemCode.NotFound, {});
        }
    }
    return true;
}

const checkClaimStep = createStep(
    'check-order-claim',
    async (claim: ClaimOrderInput, { container }) => {
        const { actor, customerId, emailKey } = claim;
        const isAllowed =
            actor.kind === ActorKind.Staff
                ? actor.role === Role.Owner
                : actor.kind === ActorKind.Customer &&
                  actor.customerId === customerId &&
                  emailKey !== null;
        if (!isAllowed) {
            throwProblem(ProblemCode.NotAllowed, {});
        }
        return new StepResponse(await isStillGuestOrder(container, claim));
    },
);

export const readPointsStep = createStep(
    'read-points-of-claimed-order',
    async (orderId: string, { container }) =>
        new StepResponse(
            await readOrderPoints(container, orderId, PointsCause.OrderClaimed),
        ),
);

const countPointsStep = createStep(
    'count-points-of-claimed-order',
    async ({ customerId, orderId }: OrderClaim, { container }) => {
        const { earned, pending } = readPosition(
            await container
                .resolve<PointsService>(POINTS_MODULE)
                .listPointsEntries(
                    { customer_id: customerId, order_id: orderId },
                    { order: { created_at: 'ASC', id: 'ASC' } },
                ),
        );
        const counted: PointsOfClaim = {
            pendingPoints: pending,
            points: earned,
        };
        return new StepResponse(counted);
    },
);

export const claimOrder = createWorkflow(
    'claim-orders',
    (claim: WorkflowData<ClaimOrderInput>) => {
        const added = withWholeOrder(claim.orderId, () => {
            const isGuestOrder = checkClaimStep(claim);
            return when({ isGuestOrder }, (given) => given.isGuestOrder).then(
                () => {
                    updateOrdersStep(
                        transform({ claim }, ({ claim: given }) => ({
                            selector: { id: given.orderId },
                            update: { customer_id: given.customerId },
                        })),
                    );
                    settleOrderPoints(readPointsStep(claim.orderId));
                    const counted = countPointsStep(claim);
                    logAction(
                        transform({ claim, counted }, (given) => ({
                            action: StaffAction.CustomerClaim,
                            channel: given.claim.channel,
                            details: {
                                orders: [given.claim.orderId],
                                points:
                                    given.counted.points +
                                    given.counted.pendingPoints,
                            },
                            key: given.claim.key,
                            person: given.claim.actor,
                            result: ActionResult.Done,
                            subject: given.claim.customerId,
                        })),
                    );
                    return counted;
                },
            );
        });
        return new WorkflowResponse({ added });
    },
);

export async function readPointsOfClaim(
    scope: MedusaContainer,
    claim: OrderClaim,
): Promise<PointsOfClaim> {
    if (!(await isStillGuestOrder(scope, claim))) {
        return NO_POINTS;
    }
    const { earned, pending } = readTarget(
        await readOrderPoints(scope, claim.orderId, PointsCause.OrderClaimed),
        readPosition([]),
    );
    return { pendingPoints: pending, points: earned };
}

export async function readOrdersToClaim(
    scope: MedusaContainer,
    email: string,
): Promise<string[]> {
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { email_key: emailKey },
            { order: { placed_at: 'ASC', id: 'ASC' } },
        );
    if (records.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', 'customer.has_account'],
            filters: { id: records.map(({ order_id }) => order_id) },
        });
    const ofGuests = new Set(
        OrdersWithCustomer.parse(data).flatMap(({ customer, id }) =>
            customer?.has_account ? [] : id,
        ),
    );
    return records.flatMap(({ order_id }) =>
        ofGuests.has(order_id) ? order_id : [],
    );
}

const askClaimLink = createWorkflow(
    'ask-claim-link',
    (input: WorkflowData<ClaimLinkInput>) => {
        allowAccountMail(MessageKind.EmailConfirm);
        const link = makeOneTimeLink({
            kind: LinkKind.ClaimOrders,
            subject: input.customerId,
            target: input.email,
        });
        queueMessage(
            transform({ input, link }, ({ input: given, link: made }) => ({
                key: `account:${MessageKind.EmailConfirm}:${made.id}`,
                kind: MessageKind.EmailConfirm,
                subject: { id: given.customerId, type: 'customer' },
                values: {
                    address: made.address,
                    email: given.email,
                    expiresAt: made.expiresAt,
                    firstName: given.firstName,
                },
            })),
        );
        return new WorkflowResponse(link.id);
    },
);

async function addOrders(
    scope: MedusaContainer,
    customerId: string,
    email: string,
): Promise<ClaimedOrders> {
    const emailKey = personKeys({ email }).emailKey ?? null;
    const added: PointsOfClaim[] = [];
    for (const orderId of await readOrdersToClaim(scope, email)) {
        const { result } = await claimOrder(scope).run({
            input: {
                actor: { customerId, kind: ActorKind.Customer },
                channel: Channel.Site,
                customerId,
                emailKey,
                key: `claim-orders:${customerId}:${orderId}`,
                orderId,
            },
        });
        if (result.added) {
            added.push(result.added);
        }
    }
    return {
        linkSent: false,
        orders: added.length,
        pendingPoints: added.reduce((sum, one) => sum + one.pendingPoints, 0),
        points: added.reduce((sum, one) => sum + one.points, 0),
    };
}

async function claimOnce(
    scope: MedusaContainer,
    customerId: string,
): Promise<ClaimedOrders> {
    const [{ email, first_name }, [profile]] = await Promise.all([
        scope.resolve(Modules.CUSTOMER).retrieveCustomer(customerId),
        scope
            .resolve<PeopleService>(PEOPLE_MODULE)
            .listCustomerProfiles({ customer_id: customerId }, { take: 1 }),
    ]);
    if (isConfirmed(email, profile?.confirmed_email)) {
        return addOrders(scope, customerId, email);
    }
    await askClaimLink(scope).run({
        input: { customerId, email, firstName: first_name ?? '' },
    });
    return { linkSent: true };
}

export async function claimOrders(
    scope: MedusaContainer,
    {
        customerId,
        key,
    }: { readonly customerId: string; readonly key: ActionKey },
): Promise<ClaimedOrders> {
    const { email } = await scope
        .resolve(Modules.CUSTOMER)
        .retrieveCustomer(customerId, { select: ['id', 'email'] });
    const { emailKey } = personKeys({ email });
    if (!emailKey) {
        throw new Error(`Customer ${customerId} has no address.`);
    }
    return underSmallLock(scope, SmallLock.address(emailKey), async () => {
        const cache = scope.resolve(Modules.CACHING);
        const cacheKey = `claim-orders:${customerId}:${key}`;
        const kept = ClaimedOrders.safeParse(
            await cache.get({ key: cacheKey }),
        );
        if (kept.success) {
            return kept.data;
        }
        const answer = await claimOnce(scope, customerId);
        await cache
            .set({
                data: answer,
                key: cacheKey,
                tags: [],
                ttl: ANSWER_KEPT_SECONDS,
            })
            .catch(captureError);
        return answer;
    });
}
