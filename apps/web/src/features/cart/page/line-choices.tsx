'use client';

import { dayWithoutYearText } from '@minomarkt/shared/format';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartLine } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { ExclamationMark } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import {
    type ShopWords,
    useShopWords,
} from '~/components/problem-text/shop-words';
import { Button } from '~/components/ui/button';
import { refusalText } from '~/features/cart/cart-texts';
import { DishChoices } from '~/features/order';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

const LOST_CHOICE: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.ChoiceOff,
    ProblemCode.ChoiceRequired,
    ProblemCode.ChoiceTooFew,
    ProblemCode.ChoiceTooMany,
]);

const NOT_OFFERED: ReadonlySet<ProblemCode> = new Set([
    ProblemCode.DishGone,
    ProblemCode.DishOff,
]);

function warningKey({ code, values }: ShopProblem): string {
    return 'group' in values ? `${code}:${values.group.id}` : code;
}

function warningText(problem: ShopProblem, words: ShopWords): string {
    const { common } = words;
    switch (problem.code) {
        case ProblemCode.HasYourAllergen: {
            return common('dish.containsYours');
        }
        case ProblemCode.DishOff:
        case ProblemCode.NotEnoughStock: {
            return common('dish.outOfStock');
        }
        default: {
            return refusalText(problem, words);
        }
    }
}

export function isOffered({ problems }: Pick<CartLine, 'problems'>): boolean {
    return problems.every(({ code }) => !NOT_OFFERED.has(code));
}

function mayChange(line: Pick<CartLine, 'hasChoices' | 'problems'>): boolean {
    return (
        isOffered(line) &&
        (line.hasChoices ||
            line.problems.some(({ code }) => LOST_CHOICE.has(code)))
    );
}

export function Warnings({
    className,
    problems,
}: {
    readonly className?: string;
    readonly problems: readonly ShopProblem[];
}) {
    const words = useShopWords();

    return problems.map((problem) => (
        <p
            className={cn(
                'mt-2 flex gap-2 text-16-17 leading-[1.3] font-bold text-primary-700',
                className,
            )}
            key={warningKey(problem)}
        >
            <span className="mt-px grid size-size-18-20 flex-none place-items-center rounded-full border-2 border-current [&>svg]:size-3/4">
                <ExclamationMark />
            </span>
            {unbroken(warningText(problem, words))}
        </p>
    ));
}

export function ChangeButton({
    className,
    name,
    onOpen,
}: {
    readonly className?: string;
    readonly name: string;
    readonly onOpen: (opener: HTMLElement) => void;
}) {
    const t = useTranslations('cart.line');

    return (
        <Button
            aria-label={t('changeName', { name })}
            className={cn(
                'relative mt-2.5 min-h-0 justify-self-start text-[15px] leading-[1.3] after:absolute after:-inset-x-1.5 after:-inset-y-3 desktop:text-[17px] noscript:hidden',
                className,
            )}
            onClick={({ currentTarget }) => {
                onOpen(currentTarget);
            }}
            size="link"
            variant="link"
        >
            <span className="link-line">{t('change')}</span>
        </Button>
    );
}

export function LineChoices({
    line,
    onOpen,
}: {
    readonly line: CartLine;
    readonly onOpen?: (opener: HTMLElement) => void;
}) {
    const t = useTranslations('cart.line');
    const locale = useLocale();

    return (
        <>
            {line.preorder && (
                <p className="mt-2 text-[15px] leading-[1.3] font-bold desktop:text-[17px]">
                    {t('pickupOn', {
                        day: dayWithoutYearText(line.preorder.day, locale),
                    })}
                </p>
            )}
            <DishChoices choices={line.choices} />
            {onOpen && mayChange(line) && (
                <ChangeButton name={line.name} onOpen={onOpen} />
            )}
            <Warnings problems={line.problems} />
        </>
    );
}
