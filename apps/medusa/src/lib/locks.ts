import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { transform } from '@medusajs/framework/workflows-sdk';
import { acquireLockStep, releaseLockStep } from '@medusajs/medusa/core-flows';
import type { DocumentKind } from '@minomarkt/shared/values/order';
import type { FormKind } from '@minomarkt/shared/values/requests';

const WAIT_SECONDS = 30;
const HOLD_SECONDS = 120;
const SMALL_HOLD_SECONDS = 10;

const LockKind = {
    Cart: 'cart',
    Catalogue: 'catalogue',
    Order: 'order',
} as const;

type LockKind = (typeof LockKind)[keyof typeof LockKind];

export const SmallLock = {
    pickup: (day: string) => `pickup:${day}` as const,
    coupon: (promotionId: string) => `coupon:${promotionId}` as const,
    points: (customerId: string) => `points:${customerId}` as const,
    couponCode: (code: string) => `coupon-code:${code}` as const,
    address: (emailKey: string) => `address:${emailKey}` as const,
    document: (kind: DocumentKind) => `document:${kind}` as const,
    request: (id: string) => `request:${id}` as const,
    requestSender: (form: FormKind, key: string) =>
        `request-sender:${form}:${key}` as const,
    reviewer: (key: string) => `reviewer:${key}` as const,
    newsletter: (emailKey: string) => `newsletter:${emailKey}` as const,
    card: (orderId: string, chatId: string) =>
        `card:${orderId}:${chatId}` as const,
    telegram: (chatId: string, userId: string) =>
        `telegram:${chatId}:${userId}` as const,
    enteredOrder: (key: string) => `entered-order:${key}` as const,
    made: (key: string) => `made:${key}` as const,
    reopened: (orderId: string) => `reopened:${orderId}` as const,
    googleMenu: () => 'google-menu' as const,
};

export type SmallLock = ReturnType<(typeof SmallLock)[keyof typeof SmallLock]>;

function withLock<Result>(
    kind: LockKind,
    id: string | string[],
    steps: (ownerId: string) => Result,
): Result {
    const ownerId = transform({}, () => crypto.randomUUID());
    acquireLockStep({
        key: id,
        ownerId,
        timeout: WAIT_SECONDS,
        ttl: HOLD_SECONDS,
    }).config({ name: `acquire-${kind}-lock` });
    const result = steps(ownerId);
    releaseLockStep({ key: id, ownerId }).config({
        name: `release-${kind}-lock`,
    });
    return result;
}

export function withCartLock<Result>(
    cartId: string | string[],
    steps: () => Result,
): Result {
    return withLock(LockKind.Cart, cartId, steps);
}

export function withOrderLock<Result>(
    orderId: string,
    steps: () => Result,
): Result {
    return withLock(LockKind.Order, orderId, steps);
}

export function withCatalogueLock<Result>(
    steps: (ownerId: string) => Result,
): Result {
    return withLock(LockKind.Catalogue, LockKind.Catalogue, steps);
}

function underLock<Result>(
    scope: MedusaContainer,
    id: string,
    work: () => Promise<Result>,
): Promise<Result> {
    return scope.resolve(Modules.LOCKING).execute(id, work, {
        timeout: WAIT_SECONDS,
        expire: HOLD_SECONDS,
    });
}

export function underCartLock<Result>(
    scope: MedusaContainer,
    cartId: string,
    work: () => Promise<Result>,
): Promise<Result> {
    return underLock(scope, cartId, work);
}

export function underCatalogueLock<Result>(
    scope: MedusaContainer,
    work: () => Promise<Result>,
): Promise<Result> {
    return underLock(scope, LockKind.Catalogue, work);
}

export function holdCatalogueLonger(
    scope: MedusaContainer,
    ownerId: string,
): Promise<void> {
    return scope.resolve(Modules.LOCKING).acquire(LockKind.Catalogue, {
        expire: HOLD_SECONDS,
        ownerId,
    });
}

export function underSmallLock<Result>(
    scope: MedusaContainer,
    lock: SmallLock,
    work: () => Promise<Result>,
): Promise<Result> {
    return scope.resolve(Modules.LOCKING).execute(lock, work, {
        timeout: WAIT_SECONDS,
        expire: SMALL_HOLD_SECONDS,
    });
}
