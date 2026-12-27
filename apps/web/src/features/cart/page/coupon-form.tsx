'use client';

import { amountText } from '@minomarkt/shared/amounts';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { AnimatePresence, motion } from 'motion/react';
import { type RefObject, useId, useRef, useState } from 'react';

import { Icon, IconName } from '~/components/icons';
import { useReducedMotion } from '~/components/motion/reduced';
import { Easing } from '~/components/motion/timing';
import { Waiting, WaitingPart } from '~/components/page/waiting';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { useCart } from '~/features/cart/cart-provider';
import { type CartWish, WishKind } from '~/features/cart/cart-wishes';
import { refusalText } from '~/features/cart/refusal-text';
import { holdPress } from '~/lib/press-guard';

const LONGEST_CODE = 100;
const FOLDED = { height: 0, opacity: 0 };
const OPEN = { height: 'auto', opacity: 1 };
const TAKE_OFF_MARK = 'data-takes-off';
const POINTS_NAME = 'Mino Punten';

type DiscountedCart = Pick<CartView, 'amounts' | 'coupons'>;

interface Discount {
    readonly cents: number;
    readonly id: string;
    readonly name: string;
    readonly takesOff: CartWish;
}

function discountsOf({ amounts, coupons }: DiscountedCart): Discount[] {
    const { pointsCents } = amounts.total;
    return [
        ...coupons.map(({ code, savingCents }) => ({
            cents: savingCents,
            id: code.toUpperCase(),
            name: `Kortingscode ${code.toUpperCase()}`,
            takesOff: { code, kind: WishKind.RemoveCoupon } as const,
        })),
        ...(pointsCents > 0
            ? [
                  {
                      cents: pointsCents,
                      id: POINTS_NAME,
                      name: POINTS_NAME,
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
    const isStill = useReducedMotion();
    const { isWaiting } = useCart();

    return (
        <Waiting isWaiting={isWaiting}>
            <ul aria-label="Kortingscode" ref={list}>
                <AnimatePresence initial={false}>
                    {discounts.map(({ cents, id, name, takesOff }) => (
                        <motion.li
                            animate={OPEN}
                            className="overflow-clip"
                            exit={FOLDED}
                            initial={FOLDED}
                            key={id}
                            transition={{
                                duration: isStill ? 0 : 0.42,
                                ease: Easing.Soft,
                            }}
                        >
                            <Badge
                                className="mb-2 flex w-full gap-space-11-12 bg-primary-800 py-0.5 pr-0.5 pl-space-16-20 text-16-18 font-bold text-white max-[359px]:grid max-[359px]:grid-cols-[minmax(0,1fr)_auto] max-[359px]:gap-x-1.5 max-[359px]:gap-y-0 max-[359px]:rounded-[19px] max-[359px]:py-2 max-[359px]:pr-1.5 max-[359px]:pl-3.5 max-[359px]:text-[15px] desktop:py-0 desktop:pr-1.5"
                                render={<div />}
                            >
                                <span className="min-w-0 leading-[1.3] wrap-anywhere">
                                    {name}
                                </span>
                                <span className="ml-auto flex-none tabular-nums max-[359px]:row-start-2 max-[359px]:ml-0">
                                    <WaitingPart>
                                        {`-${amountText(cents)}`}
                                    </WaitingPart>
                                </span>
                                <Button
                                    aria-label={`Verwijder ${name}`}
                                    className="text-white hover:bg-transparent max-[359px]:col-start-2 max-[359px]:row-span-2 max-[359px]:row-start-1 [&_svg:not([class*='size-'])]:size-size-18-20"
                                    onClick={() => {
                                        onTakeOff(takesOff);
                                    }}
                                    size="icon-xs"
                                    variant="ghost"
                                    {...{ [TAKE_OFF_MARK]: id }}
                                >
                                    <Icon name={IconName.Close} />
                                </Button>
                            </Badge>
                        </motion.li>
                    ))}
                </AnimatePresence>
            </ul>
        </Waiting>
    );
}

export function CouponForm({ cart }: { readonly cart: DiscountedCart }) {
    const { store } = useCart();
    const id = useId();
    const [code, setCode] = useState('');
    const [fault, setFault] = useState<string | null>(null);
    const [isSending, setIsSending] = useState(false);
    const list = useRef<HTMLUListElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const apply = useRef<HTMLButtonElement>(null);

    async function send(wish: CartWish) {
        const release = holdPress();
        setIsSending(true);
        const answer = await store.change(wish);
        setIsSending(false);
        release();
        return answer;
    }

    async function applyCode(): Promise<void> {
        const typed = code.trim();
        if (typed === '') {
            setFault('Voer een kortingscode in.');
            field.current?.focus({ preventScroll: true });
            return;
        }
        setFault(null);
        const answer = await send({
            code: typed,
            kind: WishKind.AddCoupon,
        });
        if (isProblem(answer)) {
            setFault(refusalText(answer));
            field.current?.focus({ preventScroll: true });
            return;
        }
        setCode('');
        list.current
            ?.querySelector<HTMLElement>(
                `[${TAKE_OFF_MARK}="${CSS.escape(typed.toUpperCase())}"]`,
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
                discounts={discountsOf(cart)}
                list={list}
                onTakeOff={(wish) => {
                    if (!isSending) {
                        void takeOff(wish);
                    }
                }}
            />
            <Field className="text-white" invalid={fault !== null}>
                <FieldLabel className="sr-only">Kortingscode</FieldLabel>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 large-text:grid-cols-1">
                    <Input
                        aria-describedby={
                            fault === null ? undefined : `${id}-fault`
                        }
                        aria-invalid={fault !== null}
                        autoCapitalize="characters"
                        autoComplete="off"
                        enterKeyHint="done"
                        id={id}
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
                        placeholder="Kortingscode"
                        ref={field}
                        spellCheck={false}
                        value={code}
                    />
                    <Button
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
                        Toepassen
                    </Button>
                </div>
                <FieldError
                    className="mt-space-9-10 text-16-17 leading-[1.35] font-semibold text-white"
                    id={`${id}-fault`}
                >
                    {fault}
                </FieldError>
            </Field>
        </div>
    );
}
