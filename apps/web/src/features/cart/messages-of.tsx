import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { type CartView, POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';
import { CartSubject } from '@minomarkt/shared/values/order';

import { MessageType, type ScreenMessage } from '~/components/messages';
import {
    NO_POINTS,
    removedCouponText,
    removedWelcomeText,
    shownCode,
} from '~/components/problem-text/cart';
import { DishPhoto, PHOTO_SIZES } from '~/features/menu';

import { addedText } from './added-text';
import { type CartEvent, type CartWish, WishKind } from './cart-wishes';
import { refusalText } from './refusal-text';
import { CART_ADDRESS } from './waiting-link';

export interface MessageFacts {
    readonly isCartPage: boolean;
    readonly undo: (removedKey: Id) => void;
    readonly welcomeAmount: string | null;
}

export interface CartMessages {
    readonly confirmations: readonly ScreenMessage[];
    readonly standing: readonly ScreenMessage[];
}

interface Ordered {
    readonly name: string;
    readonly photo: CartView['lines'][number]['photo'];
}

type Carts = Pick<CartEvent, 'after' | 'before'>;

const CART_LINK = { address: CART_ADDRESS, text: 'Winkelmandje bekijken' };

function confirm(text: string): ScreenMessage {
    return { kind: MessageType.Success, text };
}

function photoOf({ photo }: Ordered) {
    return <DishPhoto photo={photo} sizes={PHOTO_SIZES.packageWindowRest} />;
}

function lineIn(cart: CartView | null, lineId: Id): Ordered | undefined {
    return cart?.lines.find(({ id }) => id === lineId);
}

function packageIn(cart: CartView | null, key: Id): Ordered | undefined {
    return cart?.packages.find((copy) => copy.key === key);
}

function added(
    ordered: Ordered | undefined,
    pieces: number,
    { isCartPage }: MessageFacts,
): ScreenMessage[] {
    if (ordered === undefined) {
        return [];
    }
    return [
        {
            ...confirm(addedText(ordered.name, pieces)),
            photo: photoOf(ordered),
            ...(isCartPage ? {} : { link: CART_LINK }),
        },
    ];
}

function newlyRemoved({
    after,
    before,
}: Carts): CartView['removed'][number] | undefined {
    return after?.removed.findLast(
        ({ key }) => !before?.removed.some((known) => known.key === key),
    );
}

function removed(
    ordered: Ordered | undefined,
    carts: Carts,
    { undo }: MessageFacts,
): ScreenMessage[] {
    const last = newlyRemoved(carts);
    if (ordered === undefined || last === undefined) {
        return [];
    }
    return [
        {
            ...confirm(`${ordered.name} verwijderd uit winkelmandje`),
            photo: photoOf(ordered),
            undo: {
                key: last.key,
                run: () => {
                    undo(last.key);
                },
            },
        },
    ];
}

function restored(
    removedKey: Id,
    { after, before }: Carts,
    facts: MessageFacts,
): ScreenMessage[] {
    const name = before?.removed.find(({ key }) => key === removedKey)?.name;
    const back = [...(after?.packages ?? []), ...(after?.lines ?? [])].find(
        (ordered) => ordered.name === name,
    );
    return facts.isCartPage ? [] : added(back, 1, facts);
}

function isWelcome(cart: CartView | null, code: string): boolean {
    return (
        cart?.coupons.some(
            (coupon) =>
                coupon.welcome &&
                coupon.code.toUpperCase() === code.toUpperCase(),
        ) ?? false
    );
}

function welcomeArrived(
    { after, before }: Carts,
    { welcomeAmount }: MessageFacts,
): ScreenMessage[] {
    const hasArrived =
        after?.welcome.applied === true && before?.welcome.applied !== true;
    const size = welcomeAmount === null ? '' : ` van ${welcomeAmount}`;
    return hasArrived
        ? [confirm(`Je welkomstkorting${size} is toegepast.`)]
        : [];
}

function confirmationOf(
    { wish, ...carts }: CartEvent,
    facts: MessageFacts,
): ScreenMessage[] {
    const { after, before } = carts;
    switch (wish.kind) {
        case WishKind.AddDish: {
            const { dishId, pieces } = wish.order;
            return added(
                after?.lines.findLast((line) => line.dishId === dishId),
                pieces,
                facts,
            );
        }
        case WishKind.AddPackage: {
            const { packageId, pieces } = wish.order;
            return added(
                after?.packages.findLast(
                    (copy) => copy.packageId === packageId,
                ),
                pieces,
                facts,
            );
        }
        case WishKind.RemoveLine: {
            return removed(lineIn(before, wish.lineId), carts, facts);
        }
        case WishKind.RemovePackage: {
            return removed(packageIn(before, wish.packageKey), carts, facts);
        }
        case WishKind.Restore: {
            return restored(wish.removedKey, carts, facts);
        }
        case WishKind.AddCoupon: {
            return isWelcome(after, wish.code)
                ? []
                : [confirm(`Kortingscode "${wish.code}" is toegepast.`)];
        }
        case WishKind.RemoveCoupon: {
            return [
                confirm(
                    isWelcome(before, wish.code)
                        ? 'Je welkomstkorting is verwijderd.'
                        : `Kortingscode "${wish.code.toUpperCase()}" is verwijderd.`,
                ),
            ];
        }
        case WishKind.SetPoints: {
            return [
                confirm(
                    `Je Mino Punten-korting is ${wish.points > 0 ? 'toegepast' : 'verwijderd'}.`,
                ),
            ];
        }
        default: {
            return [];
        }
    }
}

export function lostCoupons(
    { after, before }: Carts,
    takenOff: string | null = null,
): ScreenMessage[] {
    return (after?.changes ?? [])
        .filter(
            ({ name, subject }) =>
                subject === CartSubject.Coupon &&
                name !== takenOff &&
                (name === POINTS_DISCOUNT ||
                    before?.coupons.some(({ code }) => code === name)),
        )
        .map(({ name, problem }) => ({
            kind: MessageType.Info,
            stays: true,
            text: isWelcome(before, name)
                ? removedWelcomeText(problem)
                : removedCouponText(shownCode(name), problem),
        }));
}

function refusedWishText(wish: CartWish, problem: ShopProblem): string {
    return wish.kind === WishKind.SetPoints &&
        problem.code === ProblemCode.CouponStandsAlone
        ? NO_POINTS
        : refusalText(problem);
}

export function messagesOf(
    event: CartEvent,
    facts: MessageFacts,
): CartMessages {
    const { problem, wish } = event;
    if (problem === null) {
        return {
            confirmations: [
                ...confirmationOf(event, facts),
                ...welcomeArrived(event, facts),
            ],
            standing: lostCoupons(
                event,
                wish.kind === WishKind.RemoveCoupon ? wish.code : null,
            ),
        };
    }
    const isShownAtField =
        wish.kind === WishKind.AddCoupon ||
        wish.kind === WishKind.RememberWelcome;
    return {
        confirmations: [],
        standing: isShownAtField
            ? []
            : [
                  {
                      kind: MessageType.Error,
                      text: refusedWishText(wish, problem),
                  },
              ],
    };
}
