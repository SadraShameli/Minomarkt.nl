import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { CartSubject, POINTS_DISCOUNT } from '@minomarkt/shared/values/order';

import { MessageType, type ScreenMessage } from '~/components/messages';
import {
    removedCouponText,
    removedWelcomeText,
    shownCode,
} from '~/components/problem-text/cart';
import type { ShopWords } from '~/components/problem-text/shop-words';
import { DishPhoto, PHOTO_SIZES } from '~/features/menu';
import { routes } from '~/lib/routes';

import { addedText, refusalText } from './cart-texts';
import type { CartEvent, CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

export interface MessageFacts {
    readonly isCartPage: boolean;
    readonly undo: (removedKey: Id) => void;
    readonly welcomeAmount: string | null;
    readonly words: ShopWords;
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
    { isCartPage, words: { common } }: MessageFacts,
): ScreenMessage[] {
    if (ordered === undefined) {
        return [];
    }
    return [
        {
            ...confirm(addedText(ordered.name, pieces, common)),
            photo: photoOf(ordered),
            ...(!isCartPage && {
                link: {
                    address: routes.cart,
                    text: common('cart.view'),
                },
            }),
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
    { undo, words: { common } }: MessageFacts,
): ScreenMessage[] {
    const last = newlyRemoved(carts);
    if (ordered === undefined || last === undefined) {
        return [];
    }
    return [
        {
            ...confirm(common('cart.removed', { name: ordered.name })),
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
    { welcomeAmount, words: { common } }: MessageFacts,
): ScreenMessage[] {
    const hasArrived =
        after?.welcome.applied === true && before?.welcome.applied !== true;
    if (!hasArrived) {
        return [];
    }
    return [
        confirm(
            welcomeAmount === null
                ? common('cart.welcomeAdded')
                : common('cart.welcomeAddedAmount', { amount: welcomeAmount }),
        ),
    ];
}

function confirmationOf(
    { wish, ...carts }: CartEvent,
    facts: MessageFacts,
): ScreenMessage[] {
    const { after, before } = carts;
    const { common, shop } = facts.words;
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
                : [confirm(common('cart.couponAdded', { code: wish.code }))];
        }
        case WishKind.RemoveCoupon: {
            return [
                confirm(
                    isWelcome(before, wish.code)
                        ? shop('welcome.removed')
                        : common('cart.couponRemoved', {
                              code: shownCode(wish.code),
                          }),
                ),
            ];
        }
        case WishKind.SetPoints: {
            return [
                confirm(
                    common(
                        wish.points > 0
                            ? 'cart.pointsAdded'
                            : 'cart.pointsRemoved',
                    ),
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
    words: ShopWords,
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
                ? removedWelcomeText(problem, words)
                : removedCouponText(shownCode(name), problem, words),
        }));
}

function refusedWishText(
    wish: CartWish,
    problem: ShopProblem,
    words: ShopWords,
): string {
    return wish.kind === WishKind.SetPoints &&
        problem.code === ProblemCode.CouponStandsAlone
        ? words.shop('points')
        : refusalText(problem, words);
}

export function messagesOf(
    event: CartEvent,
    facts: MessageFacts,
): CartMessages {
    const { problem, told, wish } = event;
    if (told) {
        return {
            confirmations: [],
            standing: told.messages.map((message) => ({
                ...message,
                stays: true,
            })),
        };
    }
    if (problem === null) {
        return {
            confirmations: [
                ...confirmationOf(event, facts),
                ...welcomeArrived(event, facts),
            ],
            standing: lostCoupons(
                event,
                facts.words,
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
                      text: refusedWishText(wish, problem, facts.words),
                  },
              ],
    };
}
