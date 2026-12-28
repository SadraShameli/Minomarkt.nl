'use client';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { POINTS_DISCOUNT } from '@minomarkt/shared/values/order';
import { X } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { type RefObject, useRef, useState } from 'react';

import { FormField } from '~/components/form-fields';
import { Waiting, WaitingPart } from '~/components/page/waiting';
import { useShopWords } from '~/components/problem-text/shop-words';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Input } from '~/components/ui/input';
import { useCart } from '~/features/cart/cart-provider';
import { refusalText } from '~/features/cart/cart-texts';
import type { CartWish } from '~/features/cart/cart-wishes';
import { WishKind } from '~/features/cart/wish-kind';
import { discountText } from '~/lib/extra-amount';
import type { Translator } from '~/lib/i18n/translator';
import { holdPress } from '~/lib/press-guard';

import { FoldingItem } from './folding-item';

const LONGEST_CODE = 100;
const TAKE_OFF_MARK = 'data-takes-off';

type DiscountedCart = Pick<CartView, 'amounts' | 'coupons'>;

interface Discount {
    readonly cents: number;
    readonly id: string;
    readonly name: string;
    readonly takesOff: CartWish;
}

function discountsOf(
    { amounts, coupons }: DiscountedCart,
    t: Translator<'common'>,
): Discount[] {
    const { pointsCents } = amounts.total;
    return [
        ...coupons.map(({ code, savingCents }) => ({
            cents: savingCents,
            id: code.toUpperCase(),
            name: t('amounts.coupon', { code: code.toUpperCase() }),
            takesOff: { code, kind: WishKind.RemoveCoupon } as const,
        })),
        ...(pointsCents > 0
            ? [
                  {
                      cents: pointsCents,
                      id: POINTS_DISCOUNT,
                      name: t('amounts.points'),
                      takesOff: { kind: WishKind.SetPoints, points: 0 },
                  } as const,
              ]
            : []),
    ];
}

function Discounts({
    discounts,
    list,
    onTakeOff,
}: {
    readonly discounts: readonly Discount[];
    readonly list: RefObject<HTMLUListElement | null>;
    readonly onTakeOff: (wish: CartWish) => void;
}) {
    const t = useTranslations('cart');
    const locale = useLocale();
    const { isWaiting } = useCart();

    return (
        <Waiting isWaiting={isWaiting}>
            <ul aria-label={t('coupon.label')} ref={list}>
                <AnimatePresence initial={false}>
                    {discounts.map(({ cents, id, name, takesOff }) => (
                        <FoldingItem key={id}>
                            <Badge
                                className="mb-2 flex w-full gap-space-11-12 bg-primary-800 py-0.5 ps-space-16-20 pe-0.5 text-16-18 font-bold text-white max-[359px]:grid max-[359px]:grid-cols-[minmax(0,1fr)_auto] max-[359px]:gap-x-1.5 max-[359px]:gap-y-0 max-[359px]:rounded-[19px] max-[359px]:py-2 max-[359px]:ps-3.5 max-[359px]:pe-1.5 max-[359px]:text-[15px] desktop:py-0 desktop:pe-1.5"
                                render={<div />}
                            >
                                <span className="min-w-0 leading-[1.3] wrap-anywhere">
                                    {name}
                                </span>
                                <span className="ms-auto flex-none tabular-nums max-[359px]:row-start-2 max-[359px]:ms-0">
                                    <WaitingPart>
                                        {discountText(cents, locale)}
                                    </WaitingPart>
                                </span>
                                <Button
                                    aria-label={t('line.remove', { name })}
                                    className="text-white hover:bg-transparent max-[359px]:col-start-2 max-[359px]:row-span-2 max-[359px]:row-start-1 [&_svg:not([class*='size-'])]:size-size-18-20"
                                    onClick={() => {
                                        onTakeOff(takesOff);
                                    }}
                                    size="icon-xs"
                                    variant="ghost"
                                    {...{ [TAKE_OFF_MARK]: id }}
                                >
                                    <X />
                                </Button>
                            </Badge>
                        </FoldingItem>
                    ))}
                </AnimatePresence>
            </ul>
        </Waiting>
    );
}

export function CouponForm({ cart }: { readonly cart: DiscountedCart }) {
    const t = useTranslations('cart.coupon');
    const words = useShopWords();
    const { cartClient } = useCart();
    const [code, setCode] = useState('');
    const [fault, setFault] = useState<string | null>(null);
    const [sent, setSent] = useState<WishKind | null>(null);
    const isSending = sent !== null;
    const list = useRef<HTMLUListElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const apply = useRef<HTMLButtonElement>(null);

    async function send(wish: CartWish) {
        const release = holdPress();
        setSent(wish.kind);
        const answer = await cartClient.change(wish);
        setSent(null);
        release();
        return answer;
    }

    async function applyCode(): Promise<void> {
        const typed = code.trim();
        if (typed === '') {
            setFault(t('missing'));
            field.current?.focus({ preventScroll: true });
            return;
        }
        setFault(null);
        const answer = await send({
            code: typed,
            kind: WishKind.AddCoupon,
        });
        if (isProblem(answer)) {
            setFault(refusalText(answer, words));
            field.current?.focus({ preventScroll: true });
            return;
        }
        setCode('');
        list.current
            ?.querySelector<HTMLElement>(
                `[${CSS.escape(TAKE_OFF_MARK)}="${CSS.escape(typed.toUpperCase())}"]`,
            )
            ?.focus({ preventScroll: true });
    }

    async function takeOff(wish: CartWish): Promise<void> {
        const answer = await send(wish);
        if (!isProblem(answer)) {
            apply.current?.focus({ preventScroll: true });
        }
    }

    return (
        <div className="mt-space-16-20 text-white noscript:hidden">
            <Discounts
                discounts={discountsOf(cart, words.common)}
                list={list}
                onTakeOff={(wish) => {
                    if (!isSending) {
                        void takeOff(wish);
                    }
                }}
            />
            <FormField
                className="text-white"
                error={fault}
                errorProps={{
                    className:
                        'mt-space-9-10 text-16-17 leading-[1.35] font-semibold text-white',
                }}
                isLabelHidden
                label={t('label')}
            >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 large-text:grid-cols-1">
                    <Input
                        autoCapitalize="characters"
                        autoComplete="off"
                        className="rounded-pill px-space-20-24"
                        enterKeyHint="done"
                        maxLength={LONGEST_CODE}
                        onChange={({ target }) => {
                            setCode(target.value);
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                if (!isSending) {
                                    void applyCode();
                                }
                            }
                        }}
                        placeholder={t('label')}
                        ref={field}
                        spellCheck={false}
                        value={code}
                    />
                    <Button
                        aria-busy={sent === WishKind.AddCoupon}
                        aria-disabled={isSending}
                        className="px-space-18-22 text-16-17 max-[359px]:px-3 max-[359px]:text-[15px]"
                        onClick={() => {
                            if (!isSending) {
                                void applyCode();
                            }
                        }}
                        ref={apply}
                        type="button"
                        variant="outline"
                    >
                        {t('apply')}
                    </Button>
                </div>
            </FormField>
        </div>
    );
}
