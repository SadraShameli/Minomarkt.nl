'use client';

import { amountText } from '@minomarkt/shared/amounts';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

import { priceNow } from './dish-price';
import { useOrderActions } from './order-actions';

export type CountedDish = Pick<
    DishCard,
    'id' | 'name' | 'offer' | 'priceCents'
>;

const STEP =
    'relative rounded-full after:absolute hover:bg-primary-200 focus-visible:rounded-full max-[360px]:size-9 max-[360px]:after:-inset-1';

export function DishCount({
    className,
    dish,
}: {
    readonly className?: string;
    readonly dish: CountedDish;
}) {
    const t = useTranslations('common');
    const locale = useLocale();
    const { amountOf, setAmount } = useOrderActions();
    const [wanted, setWanted] = useState<number | null>(null);
    const [hasPressed, setHasPressed] = useState(false);
    const latestPress = useRef(0);
    const add = useRef<HTMLButtonElement>(null);
    const less = useRef<HTMLButtonElement>(null);
    const more = useRef<HTMLButtonElement>(null);

    const amount = wanted ?? amountOf(dish.id);
    const isLast = amount === 1;
    const priceCents = priceNow(dish);
    const LessIcon = isLast ? Trash2 : Minus;

    async function change(by: number): Promise<void> {
        const next = Math.max(0, amount + by);
        latestPress.current += 1;
        const press = latestPress.current;
        flushSync(() => {
            setHasPressed(true);
            setWanted(next);
        });
        const pressed = by > 0 ? more : less;
        (next === 0 ? add : pressed).current?.focus({ preventScroll: true });
        try {
            await setAmount(dish.id, next);
        } finally {
            if (press === latestPress.current) {
                setWanted(null);
            }
        }
    }

    if (amount === 0) {
        return (
            <Button
                aria-label={t('order.dish', { dish: dish.name })}
                className={cn(
                    'relative z-1 flex-none focus-visible:rounded-full noscript:hidden',
                    className,
                )}
                onClick={() => void change(1)}
                ref={add}
                size="icon-xs"
            >
                <Plus />
            </Button>
        );
    }

    return (
        <div
            aria-label={t('amount.ofDish', { dish: dish.name })}
            className={cn(
                'relative z-1 flex min-h-touch flex-1 origin-right items-center justify-between rounded-pill bg-white rtl:origin-left noscript:hidden',
                hasPressed &&
                    'motion-safe:animate-in motion-safe:duration-250 motion-safe:ease-soft motion-safe:zoom-in-75 motion-safe:fade-in',
                className,
            )}
            data-count="filled"
            role="group"
        >
            <Button
                aria-label={t(isLast ? 'amount.remove' : 'amount.less')}
                className={STEP}
                onClick={() => void change(-1)}
                ref={less}
                size="icon-xs"
                variant="ghost"
            >
                <LessIcon className="size-size-18-20" />
            </Button>
            <span className="grid justify-items-center leading-none font-bold tabular-nums">
                <span aria-live="polite" className="text-16-18">
                    {amount}
                </span>
                {priceCents !== null && (
                    <span className="mt-0.5 text-[14px] font-semibold tracking-[-0.02em]">
                        {amountText(priceCents, { locale })}
                    </span>
                )}
            </span>
            <Button
                aria-label={t('amount.more')}
                className={STEP}
                onClick={() => void change(1)}
                ref={more}
                size="icon-xs"
                variant="ghost"
            >
                <Plus className="size-size-18-20" />
            </Button>
        </div>
    );
}
