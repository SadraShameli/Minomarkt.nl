'use server';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { getLocale, getTranslations } from 'next-intl/server';

import { PassedFor, passMessages } from '~/components/messages/pass-messages';
import type { PassedMessage } from '~/components/messages/passed-message';
import { readShopWords } from '~/components/problem-text/read-shop-words';
import type { ShopWords } from '~/components/problem-text/shop-words';
import type { CartAnswer } from '~/features/cart/cart-answer';
import { addedText, refusalText } from '~/features/cart/cart-texts';
import { SentWish } from '~/features/cart/cart-wishes';
import { WishKind } from '~/features/cart/wish-kind';
import { DirectOrderField } from '~/features/menu/direct-order-field';
import { redirect } from '~/lib/i18n/navigation';
import { routes } from '~/lib/routes';
import { forOwner } from '~/server/owner-of-page';
import {
    addCoupon,
    addDish,
    addPackage,
    changeLine,
    changePackage,
    readCart,
    removeCoupon,
    removeLine,
    removePackage,
    restoreLine,
    setPoints,
} from '~/server/shop';

import {
    type CartCall,
    changeCart,
    NOTHING_CHANGED,
    openOrderAgain,
    readCartAgain,
} from './cart-calls';

export async function submitWish(sent: SentWish): Promise<CartAnswer> {
    const input = SentWish.safeParse(sent);
    if (!input.success) {
        return NOTHING_CHANGED;
    }
    const { cancelsOrder, key, owner, wish } = input.data;
    return forOwner(owner, () => carryOut({ cancelsOrder, key, wish }));
}

function carryOut({
    cancelsOrder,
    key,
    wish,
}: Omit<SentWish, 'owner'>): Promise<CartAnswer> {
    const change = (send: CartCall['send'], makesCart = false) =>
        changeCart({ cancelsOrder, key, makesCart, send });
    switch (wish.kind) {
        case WishKind.AddCoupon: {
            return change((id) => addCoupon(id, { code: wish.code, key }));
        }
        case WishKind.AddDish: {
            return change((id) => addDish(id, { ...wish.order, key }), true);
        }
        case WishKind.AddPackage: {
            return change((id) => addPackage(id, { ...wish.order, key }), true);
        }
        case WishKind.ChangeLine: {
            const { lineId, ...changes } = wish.change;
            return change((id, moved) =>
                changeLine(id, moved.lineId(lineId), { ...changes, key }),
            );
        }
        case WishKind.ChangePackage: {
            const { packageKey, ...changes } = wish.change;
            return change((id, moved) =>
                changePackage(id, moved.packageKey(packageKey), {
                    ...changes,
                    key,
                }),
            );
        }
        case WishKind.OpenOrder: {
            return openOrderAgain({ cancelsOrder, key });
        }
        case WishKind.RememberWelcome: {
            return changeCart({ keepsOrder: true, key, send: readCart });
        }
        case WishKind.RemoveCoupon: {
            return change((id) => removeCoupon(id, { code: wish.code, key }));
        }
        case WishKind.RemoveLine: {
            return change((id, moved) =>
                removeLine(id, moved.lineId(wish.lineId), { key }),
            );
        }
        case WishKind.RemovePackage: {
            return change((id, moved) =>
                removePackage(id, moved.packageKey(wish.packageKey), { key }),
            );
        }
        case WishKind.Restore: {
            return change((id) => restoreLine(id, wish.removedKey, { key }));
        }
        case WishKind.SetPoints: {
            return change((id) => setPoints(id, { key, points: wish.points }));
        }
    }
}

function messageAfter(
    { kept, problem }: CartAnswer,
    dishId: string,
    pieces: number,
    words: ShopWords,
    someDish: string,
): PassedMessage {
    if (problem !== null) {
        return { kind: 'error', text: refusalText(problem, words) };
    }
    const line = kept?.cart.lines.findLast((one) => one.dishId === dishId);
    return {
        kind: 'success',
        text: addedText(line?.name ?? someDish, pieces, words.common),
    };
}

export async function submitDishForm(form: FormData): Promise<void> {
    const asked = form.get(DirectOrderField.DishId);
    const dishId = typeof asked === 'string' ? asked : '';
    const pieces = Number(form.get(DirectOrderField.Pieces));
    const answer = await submitWish({
        cancelsOrder: false,
        key: crypto.randomUUID(),
        owner: null,
        wish: {
            kind: WishKind.AddDish,
            order: { choices: [], dishId, pieces },
        },
    });
    const [t, words] = await Promise.all([
        getTranslations('cart'),
        readShopWords(),
    ]);
    await passMessages(
        [messageAfter(answer, dishId, pieces, words, t('dish'))],
        PassedFor.NextPage,
    );
    redirect({ href: routes.cart, locale: await getLocale() });
}

export async function askCart(owner: Id | null): Promise<CartAnswer> {
    return forOwner(owner, readCartAgain);
}
