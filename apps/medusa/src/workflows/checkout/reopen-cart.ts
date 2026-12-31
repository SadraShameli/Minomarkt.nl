import { isDeepStrictEqual } from 'node:util';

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
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { type CartNotes, ReopenedCart } from '@minomarkt/shared/shapes/cart';
import type {
    ChangedOrder,
    ReopenCartInput,
} from '@minomarkt/shared/shapes/checkout';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import type { Actor } from '@minomarkt/shared/shapes/staff';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    CancelCause,
    OrderState,
    PaymentState,
    POINTS_DISCOUNT,
} from '@minomarkt/shared/values/order';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock, underSmallLock, withCartLock } from '~/lib/locks';
import { makeOnce, scopedActionKey } from '~/lib/make-once';
import { readProblem, throwProblem } from '~/lib/problem';
import { comingOpening } from '~/modules/system/settings/coming-opening';
import { readSettings } from '~/modules/system/settings/read';
import { readFreePoints } from '~/workflows/cart-reading/cart-points';
import { givesCartBack } from '~/workflows/cart-reading/open-order';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';
import { startCart } from '~/workflows/cart-reading/start-cart';
import { codesOf } from '~/workflows/cart/apply-amounts';
import {
    checkWithRemembered,
    readRememberedCode,
} from '~/workflows/cart/apply-remembered';
import {
    answerOnce,
    type CartChange,
    type CartContact,
    changeOf,
    nextPosition,
    refillKey,
    REFRESH,
} from '~/workflows/cart/change-cart';
import {
    codeThatStandsAlone,
    staysOnCart,
} from '~/workflows/cart/check-coupon';
import { isSameDish } from '~/workflows/cart/check-line';
import { copyLinesStep, type LineToCopy } from '~/workflows/cart/copy-lines';
import { joinNotes } from '~/workflows/cart/join-carts';
import {
    type CartRow,
    findOrderOfCart,
    readCart,
    readOpenCart,
    type ShopCart,
} from '~/workflows/cart/read-cart';
import { changeNotes, readNotes } from '~/workflows/cart/write-notes';
import { orderAddresses } from '~/workflows/orders/order-addresses';
import { askMollie } from '~/workflows/payments/settle-payment';
import { isUnpaid } from '~/workflows/payments/unpaid-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { startCancel } from '~/workflows/refunds/cancel-order';

import { requireOwnCart } from './own-cart';
import {
    type AskedOrder,
    findAskedOrder,
    viewOfOrder,
} from './read-order-view';

const CartLinks = z.array(z.object({ cart_id: z.string() }));

const ENDED_ATTEMPTS: ReadonlySet<PaymentState> = new Set([
    PaymentState.Canceled,
    PaymentState.Expired,
    PaymentState.Failed,
]);

interface AskedToReopen {
    readonly actor: Actor;
    readonly asked: AskedOrder;
    readonly input: ReopenCartInput;
    readonly language: Locale;
}

interface Reopening {
    readonly actor: Actor;
    readonly cartId: string;
    readonly key: string;
    readonly oldCartId: string;
    readonly orderId: string;
}

interface Emptying extends Reopening {
    readonly refilled: Refilled;
}

interface Refilled {
    readonly before: CartNotes;
    readonly written: Partial<CartNotes>;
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
        return new StepResponse<RefillPlan & Refilled>({
            before: cart.notes,
            change,
            copies: isDone ? [] : copies,
            written: isDone ? {} : change.notes,
        });
    },
);

const refillCart = createWorkflow(
    'refill-cart',
    (input: WorkflowData<Reopening>) => {
        const refilled = withCartLock(input.cartId, () => {
            const plan = planRefill(input);
            copyLinesStep(
                transform({ input, plan }, (data) => ({
                    cartId: data.input.cartId,
                    lines: data.plan.copies,
                })),
            );
            answerOnce(
                transform({ input }, (data) => ({
                    cartId: data.input.cartId,
                    key: refillKey(data.input.orderId),
                })),
                () => transform({ plan }, (data) => data.plan.change),
            );
            return transform({ plan }, ({ plan: { before, written } }) => ({
                before,
                written,
            }));
        });
        return new WorkflowResponse(refilled);
    },
);

function notesBefore(
    now: CartNotes,
    { before, written }: Refilled,
): Partial<CartNotes> {
    const isUntouched = (name: keyof CartNotes): boolean =>
        Object.hasOwn(written, name) &&
        isDeepStrictEqual(now[name], written[name]);
    return {
        ...(isUntouched('language') && { language: before.language }),
        ...(isUntouched('measuring') && { measuring: before.measuring }),
        ...(isUntouched('note') && { note: before.note }),
        ...(isUntouched('pickup') && {
            pickup: before.pickup,
            pickupByShop: before.pickupByShop,
            pickupConfirmed: before.pickupConfirmed,
        }),
        ...(isUntouched('way') &&
            isUntouched('method') && {
                method: before.method,
                way: before.way,
            }),
    };
}

export function withoutRefill(
    cart: ShopCart,
    old: Pick<ShopCart, 'lines'>,
    orderId: string,
    refilled: Refilled,
): CartChange {
    const { handledActions } = cart.notes;
    const others = handledActions.filter(
        ({ key }) => key !== refillKey(orderId),
    );
    if (others.length === handledActions.length) {
        return changeOf(cart.id, { answer: cart.id });
    }
    const left = old.lines.flatMap((line) => {
        const same = cart.lines.find((other) => isSameLine(other, line));
        return same === undefined
            ? []
            : [{ lineId: same.id, pieces: same.pieces - line.pieces }];
    });
    return changeOf(cart.id, {
        answer: cart.id,
        notes: {
            ...notesBefore(cart.notes, refilled),
            handledActions: others,
        },
        refresh: REFRESH,
        removedIds: left
            .filter(({ pieces }) => pieces <= 0)
            .map(({ lineId }) => lineId),
        rewritten: left
            .filter(({ pieces }) => pieces > 0)
            .map(({ lineId, pieces }) => ({
                data: { quantity: pieces },
                lineId,
            })),
    });
}

const planEmptying = createStep(
    'plan-emptying-refill',
    async (
        { cartId, oldCartId, orderId, refilled }: Emptying,
        { container },
    ) => {
        const [cart, old] = await Promise.all([
            readOpenCart(container, cartId),
            readCart(container, oldCartId),
        ]);
        return new StepResponse(withoutRefill(cart, old, orderId, refilled));
    },
);

const emptyRefill = createWorkflow(
    'empty-refill',
    (input: WorkflowData<Emptying>) => {
        const cartId = withCartLock(input.cartId, () =>
            answerOnce(
                transform({ input }, (data) => ({
                    cartId: data.input.cartId,
                    key: crypto.randomUUID(),
                })),
                () => planEmptying(input),
            ),
        );
        return new WorkflowResponse({ cartId });
    },
);

async function closeOldOrder(
    scope: MedusaContainer,
    { actor, key, orderId }: Reopening,
): Promise<void> {
    const isClosed = async (): Promise<boolean> =>
        givesCartBack(await readOrderRecord(scope, orderId));
    if (await isClosed()) {
        return;
    }
    try {
        await startCancel(scope, {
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
}

async function moveDishes(
    scope: MedusaContainer,
    reopening: Reopening,
): Promise<void> {
    const { result: refilled } = await refillCart(scope).run({
        input: reopening,
    });
    try {
        await closeOldOrder(scope, reopening);
    } catch (error) {
        await emptyRefill(scope)
            .run({ input: { ...reopening, refilled } })
            .catch(captureError);
        throw error;
    }
}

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
    orderId: string,
): Promise<string> {
    if (cartId !== null && (await isUsable(scope, cartId, actor))) {
        return cartId;
    }
    const start = () => startCart(scope, { actor, channel: Channel.Site, key });
    const started = await makeOnce(scope, `cart-for-order:${orderId}`, start);
    return (await isUsable(scope, started, actor)) ? started : start();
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

async function mayReopen(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const record = await readOrderRecord(scope, orderId);
    return isUnpaid(record.state) || givesCartBack(record);
}

const MovedCart = ReopenedCart.pick({ cartId: true, lines: true });
const ReopenResult = z.union([MovedCart, z.object({ number: z.string() })]);

async function reopenOnce(
    scope: MedusaContainer,
    request: AskedToReopen,
    orderId: string,
): Promise<z.infer<typeof ReopenResult>> {
    const { actor, input, language } = request;
    await askMollie(scope, orderId);
    const [view, isPossible] = await Promise.all([
        viewOfOrder(scope, orderId, language),
        mayReopen(scope, orderId),
    ]);
    if (!isPossible) {
        return { number: view.number };
    }
    requireNoCheckByBank(view);
    if (!input.cancelsOrder) {
        await requireConsent(scope, orderId, view);
    }
    await requireOrdering(scope, orderId);
    const reopening: Reopening = {
        actor,
        cartId: await findTarget(scope, request, orderId),
        key: input.key,
        oldCartId: await findCartOfOrder(scope, orderId),
        orderId,
    };
    try {
        await moveDishes(scope, reopening);
    } catch (error) {
        if (await mayReopen(scope, orderId)) {
            throw error;
        }
        return { number: view.number };
    }
    await addOldDiscounts(scope).run({ input: reopening }).catch(captureError);
    const { cartId, oldCartId } = reopening;
    const [now, old] = await Promise.all([
        readCart(scope, cartId),
        readCart(scope, oldCartId),
    ]);
    return { cartId, lines: movedLines(now, old) };
}

export async function reopenCart(
    scope: MedusaContainer,
    request: AskedToReopen,
): Promise<ChangedOrder> {
    const { orderId, rememberLanguage } = await findAskedOrder(
        scope,
        request.asked,
    );
    await rememberLanguage(request.language);
    const result = await makeOnce(
        scope,
        scopedActionKey(`reopen-cart:${orderId}:${request.input.key}`),
        () =>
            underSmallLock(scope, SmallLock.reopened(orderId), () =>
                reopenOnce(scope, request, orderId),
            ),
    );
    const saved = ReopenResult.parse(result);
    if ('number' in saved) {
        return viewOfOrder(scope, orderId, request.language);
    }
    await requireOwnCart(scope, {
        cartId: saved.cartId,
        customerId: request.asked.customerId,
    });
    return {
        ...saved,
        cart: await readCartView(scope, saved.cartId, request.language),
    };
}
