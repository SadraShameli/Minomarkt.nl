import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type CartNotes,
    POINTS_DISCOUNT,
    ReopenedCart,
} from '@minomarkt/shared/shapes/cart';
import type {
    ChangedOrder,
    ReopenCartInput,
} from '@minomarkt/shared/shapes/checkout';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import {
    CancelCause,
    OrderState,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCartLock } from '~/lib/locks';
import { readProblem, throwProblem } from '~/lib/problem';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';

import { readFreePoints } from '../cart-reading/cart-points.ts';
import { givesCartBack } from '../cart-reading/open-order.ts';
import { readCartView } from '../cart-reading/read-cart-view.ts';
import { startCart } from '../cart-reading/start-cart.ts';
import { codesOf } from '../cart/apply-amounts.ts';
import {
    checkWithRemembered,
    readRememberedCode,
} from '../cart/apply-remembered.ts';
import {
    answerOnce,
    type CartChange,
    type CartContact,
    changeOf,
    nextPosition,
    REFRESH,
} from '../cart/change-cart.ts';
import { codeThatStandsAlone, staysOnCart } from '../cart/check-coupon.ts';
import { isSameDish } from '../cart/check-line.ts';
import { copyLinesStep, type LineToCopy } from '../cart/copy-lines.ts';
import { joinNotes } from '../cart/join-carts.ts';
import {
    type CartRow,
    readCart,
    readOpenCart,
    type ShopCart,
} from '../cart/read-cart.ts';
import { changeNotes, readNotes } from '../cart/write-notes.ts';
import { findOrderOfCart } from '../hooks/complete-cart.ts';
import { orderAddresses } from '../orders/order-addresses.ts';
import { askMollie } from '../payments/settle-payment.ts';
import { isUnpaid, readOrderRecord } from '../payments/unpaid-order.ts';
import { startCancel } from '../refunds/cancel-order.ts';
import { requireOwnCart } from './own-cart.ts';
import {
    type AskedOrder,
    findAskedOrder,
    viewOfOrder,
} from './read-order-view.ts';

const CartLinks = z.array(z.object({ cart_id: z.string() }));

const ANSWER_KEPT_SECONDS = 60 * 60;

const ENDED_ATTEMPTS: ReadonlySet<PaymentState> = new Set([
    PaymentState.Canceled,
    PaymentState.Expired,
    PaymentState.Failed,
]);

interface AskedToReopen {
    readonly actor: Actor;
    readonly asked: AskedOrder;
    readonly input: ReopenCartInput;
}

interface Reopening {
    readonly actor: Actor;
    readonly cartId: string;
    readonly key: string;
    readonly oldCartId: string;
    readonly orderId: string;
}

export interface RefillPlan {
    readonly change: CartChange;
    readonly copies: readonly LineToCopy[];
}

function isSameLine(one: CartRow, other: CartRow): boolean {
    return one.package === null || other.package === null
        ? isSameDish(one, other)
        : one.package.key === other.package.key &&
              one.package.itemId === other.package.itemId;
}

function missingContact(cart: ShopCart, old: ShopCart): CartContact {
    const address = {
        ...(!cart.firstName && old.firstName && { first_name: old.firstName }),
        ...(!cart.lastName && old.lastName && { last_name: old.lastName }),
        ...(!cart.phone && old.phone && { phone: old.phone }),
    };
    return {
        ...(!cart.email && old.email && { email: old.email }),
        ...(cart.addressId !== null &&
            Object.keys(address).length > 0 && {
                shipping_address: { ...address, id: cart.addressId },
            }),
    };
}

export function refilling(cart: ShopCart, old: ShopCart): RefillPlan {
    const firstPosition = nextPosition(cart);
    const sameIn = (line: CartRow): CartRow | undefined =>
        cart.lines.find((other) => isSameLine(other, line));
    const { discountOrder, pointsWanted, rememberedWelcome, removedLines } =
        cart.notes;
    return {
        change: changeOf(cart.id, {
            answer: cart.id,
            contact: missingContact(cart, old),
            notes: {
                ...joinNotes(cart.notes, old.notes, firstPosition),
                discountOrder,
                pointsWanted,
                rememberedWelcome,
                removedLines,
            },
            refresh: REFRESH,
            rewritten: old.lines.flatMap((line) => {
                const same = sameIn(line);
                return same === undefined
                    ? []
                    : [
                          {
                              data: { quantity: same.pieces + line.pieces },
                              lineId: same.id,
                          },
                      ];
            }),
        }),
        copies: old.lines
            .filter((line) => sameIn(line) === undefined)
            .map(({ id, position }) => ({
                lineId: id,
                position: firstPosition + position,
            })),
    };
}

export function movedLines(
    { lines }: Pick<ShopCart, 'lines'>,
    old: Pick<ShopCart, 'lines'>,
): ReopenedCart['lines'] {
    return old.lines.flatMap((line) => {
        const moved = lines.find((other) => isSameLine(other, line));
        return moved === undefined
            ? []
            : [{ newLineId: moved.id, oldLineId: line.id }];
    });
}

function refillKey(orderId: string): string {
    return `reopen-${orderId}`;
}

const planRefill = createStep(
    'plan-refill',
    async ({ cartId, oldCartId, orderId }: Reopening, { container }) => {
        const [cart, old] = await Promise.all([
            readOpenCart(container, cartId),
            readCart(container, oldCartId),
        ]);
        const isDone = cart.notes.handledActions.some(
            ({ key }) => key === refillKey(orderId),
        );
        const { change, copies } = refilling(cart, old);
        return new StepResponse<RefillPlan>({
            change,
            copies: isDone ? [] : copies,
        });
    },
);

const refillCart = createWorkflow(
    'refill-cart',
    (input: WorkflowData<Reopening>) => {
        const cartId = withCartLock(input.cartId, () => {
            const plan = planRefill(input);
            copyLinesStep(
                transform({ input, plan }, (data) => ({
                    cartId: data.input.cartId,
                    lines: data.plan.copies,
                })),
            );
            return answerOnce(
                transform({ input }, (data) => ({
                    cartId: data.input.cartId,
                    key: refillKey(data.input.orderId),
                })),
                () => transform({ plan }, (data) => data.plan.change),
            );
        });
        return new WorkflowResponse({ cartId });
    },
);

const closeOldOrder = createStep(
    'close-old-order',
    async ({ actor, key, orderId }: Reopening, { container }) => {
        const isClosed = async (): Promise<boolean> =>
            givesCartBack(await readOrderRecord(container, orderId));
        if (await isClosed()) {
            return new StepResponse(undefined);
        }
        try {
            await startCancel(container, {
                actor,
                cause: CancelCause.Changed,
                channel: Channel.Site,
                key,
                orderId,
                reason: '',
            });
        } catch (error) {
            if (!(await isClosed())) {
                throw error;
            }
            if (readProblem(error) === null) {
                captureError(error);
            }
        }
        return new StepResponse(undefined);
    },
);

const reopen = createWorkflow(
    'reopen-cart',
    (input: WorkflowData<Reopening>) => {
        const { cartId } = refillCart.runAsStep({ input });
        closeOldOrder(input);
        return new WorkflowResponse({ cartId });
    },
);

async function pointsFor(
    scope: MedusaContainer,
    cart: ShopCart,
    old: ShopCart,
): Promise<number> {
    if (cart.notes.pointsWanted > 0 || old.notes.pointsWanted === 0) {
        return cart.notes.pointsWanted;
    }
    const [{ enabled, minimumPoints }, free] = await Promise.all([
        readSettings(SettingGroup.Points),
        readFreePoints(scope, cart),
    ]);
    const { pointsWanted } = old.notes;
    return enabled && pointsWanted >= minimumPoints && pointsWanted <= free
        ? pointsWanted
        : 0;
}

const planDiscounts = createStep(
    'plan-old-discounts',
    async ({ cartId, oldCartId }: Reopening, { container }) => {
        const [cart, old] = await Promise.all([
            readOpenCart(container, cartId),
            readCart(container, oldCartId),
        ]);
        const notes = {
            discountOrder: [
                ...new Set([
                    ...cart.notes.discountOrder,
                    ...old.notes.discountOrder,
                ]),
            ],
            pointsWanted: await pointsFor(container, cart, old),
            rememberedWelcome:
                cart.notes.rememberedWelcome || old.notes.rememberedWelcome,
        };
        const joined = { ...cart, notes: { ...cart.notes, ...notes } };
        const [remembered, coupons] = await Promise.all([
            readRememberedCode(container, joined),
            checkWithRemembered(container, joined, [
                ...new Set([...codesOf(cart), ...codesOf(old)]),
            ]),
        ]);
        const staying = coupons.filter(staysOnCart).map(({ code }) => code);
        const lonely = await codeThatStandsAlone(container, staying);
        return new StepResponse(
            changeOf(cartId, {
                answer: cartId,
                notes: {
                    ...notes,
                    ...(lonely !== null && { pointsWanted: 0 }),
                },
                refresh: {
                    ...REFRESH,
                    promoCodes: staying.filter((code) => code !== remembered),
                },
            }),
        );
    },
);

export function withLostNames(
    { discountOrder, pointsWanted }: CartNotes,
    old: Pick<ShopCart, 'notes' | 'promotions'>,
): string[] {
    const hasLostPoints = pointsWanted === 0 && old.notes.pointsWanted > 0;
    return [
        ...new Set([
            ...discountOrder,
            ...codesOf(old),
            ...(hasLostPoints ? [POINTS_DISCOUNT] : []),
        ]),
    ];
}

const keepLostNames = createStep(
    'keep-lost-names',
    async ({ cartId, oldCartId }: Reopening, { container }) => {
        const [notes, old] = await Promise.all([
            readNotes(container, cartId),
            readCart(container, oldCartId),
        ]);
        const before = await changeNotes(container, {
            cartId,
            notes: { discountOrder: withLostNames(notes, old) },
        });
        return new StepResponse(undefined, before);
    },
    async (before, { container }) => {
        if (before) {
            await changeNotes(container, before);
        }
    },
);

const addOldDiscounts = createWorkflow(
    'add-old-discounts',
    (input: WorkflowData<Reopening>) => {
        const cartId = withCartLock(input.cartId, () => {
            const answer = answerOnce(
                transform({ input }, (data) => ({
                    cartId: data.input.cartId,
                    key: `${refillKey(data.input.orderId)}-discounts`,
                })),
                () => planDiscounts(input),
            );
            keepLostNames(input);
            return answer;
        });
        return new WorkflowResponse({ cartId });
    },
);

async function findCartOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<string> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['cart_id'],
            filters: { order_id: orderId },
        });
    const [link] = CartLinks.parse(data);
    return link?.cart_id ?? throwProblem(ProblemCode.NotFound, {});
}

async function isUsable(
    scope: MedusaContainer,
    cartId: string,
    actor: Actor,
): Promise<boolean> {
    const customerId =
        actor.kind === ActorKind.Customer ? actor.customerId : null;
    try {
        await requireOwnCart(scope, { cartId, customerId });
    } catch (error) {
        if (readProblem(error) === null) {
            throw error;
        }
        return false;
    }
    return (await findOrderOfCart(scope, cartId)) === null;
}

async function findTarget(
    scope: MedusaContainer,
    { actor, input: { cartId, key } }: AskedToReopen,
): Promise<string> {
    if (cartId !== null && (await isUsable(scope, cartId, actor))) {
        return cartId;
    }
    return startCart(scope, { actor, channel: Channel.Site, key });
}

function requireNoCheckByBank({ lastAttempt, state }: OrderView): void {
    if (
        state === OrderState.WaitingForPayment &&
        lastAttempt?.state === PaymentState.Pending
    ) {
        throwProblem(ProblemCode.PaymentUnanswered, {});
    }
}

export function isBeingPaid({
    lastAttempt,
    state,
}: Pick<OrderView, 'lastAttempt' | 'state'>): boolean {
    return (
        state === OrderState.WaitingForPayment &&
        (lastAttempt === null || !ENDED_ATTEMPTS.has(lastAttempt.state))
    );
}

async function requireConsent(
    scope: MedusaContainer,
    orderId: string,
    view: OrderView,
): Promise<void> {
    if (isBeingPaid(view)) {
        const { access_key: key, visible_number: number } =
            await readOrderRecord(scope, orderId);
        const { address } = orderAddresses(String(number), key);
        throwProblem(ProblemCode.CartAlreadyOrdered, { address });
    }
}

async function requireOrdering(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const [ordering, { state }] = await Promise.all([
        readSettings(SettingGroup.Ordering, { fresh: true }),
        readOrderRecord(scope, orderId),
    ]);
    if (!ordering.enabled && isUnpaid(state)) {
        throwProblem(ProblemCode.OrderingOff, {
            reopensAt: comingOpening(ordering),
        });
    }
}

async function readKept(
    scope: MedusaContainer,
    key: string,
): Promise<ReopenedCart | null> {
    const kept = ReopenedCart.safeParse(
        await scope.resolve(Modules.CACHING).get({ key }),
    );
    return kept.success ? kept.data : null;
}

async function mayReopen(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const record = await readOrderRecord(scope, orderId);
    return isUnpaid(record.state) || givesCartBack(record);
}

async function answerFrom(
    scope: MedusaContainer,
    { cartId, oldCartId }: Reopening,
): Promise<ReopenedCart> {
    const old = await readCart(scope, oldCartId);
    return {
        cart: await readCartView(scope, cartId),
        cartId,
        lines: movedLines(await readCart(scope, cartId), old),
    };
}

export async function reopenCart(
    scope: MedusaContainer,
    request: AskedToReopen,
): Promise<ChangedOrder> {
    const { actor, asked, input } = request;
    const orderId = await findAskedOrder(scope, asked);
    const answerKey = `reopen-cart:${orderId}:${input.key}`;
    const kept = await readKept(scope, answerKey);
    if (kept) {
        return kept;
    }
    await askMollie(scope, orderId);
    const view = await viewOfOrder(scope, orderId);
    if (!(await mayReopen(scope, orderId))) {
        return view;
    }
    requireNoCheckByBank(view);
    if (!input.cancelsOrder) {
        await requireConsent(scope, orderId, view);
    }
    await requireOrdering(scope, orderId);
    const reopening: Reopening = {
        actor,
        cartId: await findTarget(scope, request),
        key: input.key,
        oldCartId: await findCartOfOrder(scope, orderId),
        orderId,
    };
    try {
        await reopen(scope).run({ input: reopening });
    } catch (error) {
        if (await mayReopen(scope, orderId)) {
            throw error;
        }
        return viewOfOrder(scope, orderId);
    }
    await addOldDiscounts(scope)
        .run({ input: reopening })
        .catch(captureError);
    const answer = await answerFrom(scope, reopening);
    await scope
        .resolve(Modules.CACHING)
        .set({
            data: answer,
            key: answerKey,
            tags: [],
            ttl: ANSWER_KEPT_SECONDS,
        })
        .catch(captureError);
    return answer;
}
