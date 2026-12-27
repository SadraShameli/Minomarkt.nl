'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import { motion, type MotionValue, useTransform } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Basket } from '~/components/drawings/basket';
import { Cookie } from '~/components/drawings/cookie';
import { CookieStacks } from '~/components/drawings/cookie-stacks';
import { Megaphone } from '~/components/drawings/megaphone';
import { Progress, ProgressValue } from '~/components/ui/progress';
import { forwardOf } from '~/lib/i18n/forward';
import { cn } from '~/lib/utils';

import { type BEHIND, FLAT, openingOf, poseBehind } from './pile';

export const START = 'start';

export const CARDS = [
    START,
    ConsentKind.Functional,
    ConsentKind.Statistics,
    ConsentKind.Marketing,
] as const;
export type CardName = (typeof CARDS)[number];

export const LAST = CARDS.length - 1;

const DRAWINGS = {
    [START]: Cookie,
    [ConsentKind.Functional]: Basket,
    [ConsentKind.Statistics]: CookieStacks,
    [ConsentKind.Marketing]: Megaphone,
} as const;

const WORDS_LEAVE = { duration: 0.12, ease: 'easeInOut' } as const;
const WORDS_COME = {
    delay: 0.126,
    duration: 0.174,
    ease: [0.33, 1, 0.68, 1],
} as const;
const WORDS_AWAY = { after: 22, before: -18 } as const;
const ROCK = { rotate: [0, -10, 6, 0] };
const ROCKING = { duration: 0.9, ease: [0.45, 0, 0.3, 1] } as const;

type SheetProps = {
    readonly isShown: boolean;
    readonly isSmallScreen: boolean;
    readonly leanX: MotionValue<number>;
    readonly leanY: MotionValue<number>;
    readonly order: number;
    readonly sheet: (typeof BEHIND)[number];
};

export function Sheet({
    isShown,
    isSmallScreen,
    leanX,
    leanY,
    order,
    sheet,
}: SheetProps) {
    const x = useTransform(leanX, (lean) => -sheet.depth * lean);
    const y = useTransform(leanY, (lean) => -sheet.depth * lean);

    return (
        <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{ x, y }}
        >
            <motion.div
                animate={
                    isShown
                        ? { ...poseBehind(sheet, isSmallScreen), opacity: 1 }
                        : { ...FLAT, opacity: 0 }
                }
                className="absolute inset-0 origin-bottom overflow-clip rounded-[28px] bg-primary-100 shadow-card-pile desktop:rounded-2xl"
                initial={{ ...FLAT, opacity: 0 }}
                transition={openingOf(order)}
            >
                <div
                    className={cn(
                        'absolute inset-0 bg-primary-400',
                        sheet.look,
                    )}
                />
            </motion.div>
        </motion.div>
    );
}

type WordsProps = {
    readonly children: ReactNode;
    readonly hold: MotionValue<number>;
    readonly isCurrent: boolean;
    readonly isPassed: boolean;
    readonly label: string;
};

export function Words({
    children,
    hold,
    isCurrent,
    isPassed,
    label,
}: WordsProps) {
    const forward = forwardOf(useLocale());

    return (
        <motion.div
            animate={{
                opacity: isCurrent ? 1 : 0,
                x: isCurrent
                    ? 0
                    : (isPassed ? WORDS_AWAY.before : WORDS_AWAY.after) *
                      forward,
            }}
            aria-describedby={`${label}-text`}
            aria-labelledby={`${label}-title`}
            className="[grid-area:1/1]"
            data-current={isCurrent ? '' : undefined}
            inert={!isCurrent}
            initial={false}
            role="group"
            transition={isCurrent ? WORDS_COME : WORDS_LEAVE}
        >
            <motion.div
                className="flex h-full flex-col"
                style={{ x: isCurrent ? hold : 0 }}
            >
                {children}
            </motion.div>
        </motion.div>
    );
}

export function CardDrawing({ name }: { readonly name: CardName }) {
    const Drawing = DRAWINGS[name];

    return (
        <motion.div
            className="h-full flex-none short:hidden [&_svg]:h-full [&_svg]:w-auto"
            transition={ROCKING}
            whileHover={ROCK}
        >
            <Drawing />
        </motion.div>
    );
}

export function Steps({ step }: { readonly step: number }) {
    const t = useTranslations('consent');
    const text = t('progress', { card: step, cards: LAST });

    return (
        <Progress
            aria-label={t('choosePerKind')}
            className="me-auto [&_[data-slot=progress-track]]:hidden"
            getAriaValueText={() => text}
            max={LAST}
            value={step}
        >
            <ProgressValue className="ms-0 whitespace-nowrap">
                {() => text}
            </ProgressValue>
        </Progress>
    );
}
