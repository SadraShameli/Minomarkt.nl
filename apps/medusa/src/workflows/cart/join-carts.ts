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
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartNotes, JoinCartsInput } from '@minomarkt/shared/shapes/cart';
import { z } from 'zod';

import { takeTurns } from '~/lib/do-each';
import { withCartLock } from '~/lib/locks';
import { throwProblem } from '~/lib/problem';

import { codesOf } from './apply-amounts';
import {
    answerOnce,
    type CartChange,
    type CartContact,
    changeOf,
    isRefill,
    nextPosition,
    REFRESH,
    type RewrittenLine,
} from './change-cart';
import { codeThatStandsAlone } from './check-coupon';
import { isSameDish } from './check-line';
import { readCart, readOpenCart, type ShopCart } from './read-cart';

interface FoundCarts {
    readonly cartId: string;
    readonly lockIds: string[];
}

const Carts = z.array(z.object({ id: z.string() }));

function requireOwnCart({ customer }: ShopCart, customerId: string): void {
    if (customer !== null && customer.id !== customerId) {
        throwProblem(ProblemCode.NotFound, {});
    }
}

export async function findCartOfAccount(
    scope: MedusaContainer,
    customerId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'cart',
            fields: ['id'],
            filters: { completed_at: null, customer_id: customerId },
            pagination: { order: { updated_at: 'DESC' }, take: 1 },
        });
    return Carts.parse(data)[0]?.id ?? null;
}

function timeOfTwo(
    account: CartNotes,
    guest: CartNotes,
): Pick<CartNotes, 'pickup' | 'pickupByShop'> {
    const isChosen = ({ pickup, pickupByShop }: CartNotes) =>
        pickup !== null && !pickupByShop;
    const { pickup, pickupByShop } =
        guest.pickup === null || (isChosen(account) && !isChosen(guest))
            ? account
            : guest;
    return { pickup, pickupByShop };
}

export function joinNotes(
    account: CartNotes,
    guest: CartNotes,
    firstPosition: number,
): Omit<CartNotes, 'handledActions' | 'keptUntil'> {
    return {
        language: guest.language,
        ...timeOfTwo(account, guest),
        way: guest.way ?? account.way,
        method: guest.way === null ? account.method : guest.method,
        pointsWanted: account.pointsWanted,
        discountOrder: [
            ...new Set([...guest.discountOrder, ...account.discountOrder]),
        ],
        rememberedWelcome: guest.rememberedWelcome || account.rememberedWelcome,
        removedLines: [
            ...account.removedLines,
            ...guest.removedLines.map((removed) => ({
                ...removed,
                lines: removed.lines.map((line) => ({
                    ...line,
                    position: firstPosition + line.position,
                })),
                position: firstPosition + removed.position,
            })),
        ],
        pickupConfirmed: false,
        measuring: guest.measuring ?? account.measuring,
        note: guest.note || account.note,
    };
}

function missingContact(account: ShopCart, guest: ShopCart): CartContact {
    const missing = {
        ...(!account.firstName &&
            guest.firstName && { first_name: guest.firstName }),
        ...(!account.lastName &&
            guest.lastName && { last_name: guest.lastName }),
        ...(!account.phone && guest.phone && { phone: guest.phone }),
    };
    return account.addressId === null || Object.keys(missing).length === 0
        ? {}
        : { shipping_address: { ...missing, id: account.addressId } };
}

export function joining(account: ShopCart, guest: ShopCart): CartChange {
    const firstPosition = nextPosition(account);
    const rewritten: RewrittenLine[] = [];
    const removedIds = guest.depositLine ? [guest.depositLine.id] : [];
    for (const line of guest.lines) {
        const equal = account.lines.find((other) => isSameDish(other, line));
        if (equal === undefined) {
            rewritten.push({
                data: {
                    cart_id: account.id,
                    metadata: { position: firstPosition + line.position },
                },
                lineId: line.id,
            });
        } else {
            rewritten.push({
                data: { quantity: equal.pieces + line.pieces },
                lineId: equal.id,
            });
            removedIds.push(line.id);
        }
    }
    return changeOf(account.id, {
        answer: account.id,
        contact: missingContact(account, guest),
        emptiedCartId: guest.id,
        rewritten,
        notes: {
            ...joinNotes(account.notes, guest.notes, firstPosition),
            handledActions: [
                ...account.notes.handledActions,
                ...guest.notes.handledActions
                    .filter(isRefill)
                    .map(({ key }) => ({ answer: account.id, key })),
            ],
        },
        refresh: REFRESH,
        removedIds,
    });
}

const findCarts = createStep(
    'find-carts',
    async ({ customerId, guestCartId }: JoinCartsInput, { container }) => {
        const guest = await readCart(container, guestCartId);
        requireOwnCart(guest, customerId);
        const accountCartId =
            guest.customer === null
                ? await findCartOfAccount(container, customerId)
                : null;
        const cartId = accountCartId ?? guestCartId;
        const found: FoundCarts = {
            cartId,
            lockIds: [...new Set([cartId, guestCartId])].toSorted(),
        };
        return new StepResponse(found);
    },
);

const planJoinedCarts = createStep(
    'plan-joined-carts',
    async (
        {
            cartId,
            customerId,
            guestCartId,
        }: Pick<JoinCartsInput, 'customerId' | 'guestCartId'> &
            Pick<FoundCarts, 'cartId'>,
        { container },
    ) => {
        const turn = takeTurns();
        const [guest, account] = await Promise.all([
            readOpenCart(container, guestCartId, turn),
            cartId === guestCartId
                ? null
                : readOpenCart(container, cartId, turn),
        ]);
        requireOwnCart(guest, customerId);
        if (account !== null) {
            const change = joining(account, guest);
            const lonely = await codeThatStandsAlone(container, codesOf(guest));
            return new StepResponse(
                lonely === null
                    ? change
                    : {
                          ...change,
                          notes: { ...change.notes, pointsWanted: 0 },
                      },
            );
        }
        if (guest.customer !== null) {
            return new StepResponse(changeOf(cartId, { answer: cartId }));
        }
        const { email } = await container
            .resolve(Modules.CUSTOMER)
            .retrieveCustomer(customerId, { select: ['id', 'email'] });
        return new StepResponse(
            changeOf(cartId, {
                answer: cartId,
                contact: { customer_id: customerId, email },
                refresh: REFRESH,
            }),
        );
    },
);

export const joinCarts = createWorkflow(
    'join-carts',
    (input: WorkflowData<JoinCartsInput>) => {
        const found = findCarts(input);
        const cartId = withCartLock(found.lockIds, () =>
            answerOnce(
                transform({ found, input }, (data) => ({
                    cartId: data.found.cartId,
                    key: data.input.key,
                })),
                () =>
                    planJoinedCarts(
                        transform({ found, input }, (data) => ({
                            cartId: data.found.cartId,
                            customerId: data.input.customerId,
                            guestCartId: data.input.guestCartId,
                        })),
                    ),
            ),
        );
        return new WorkflowResponse({ cartId });
    },
);
