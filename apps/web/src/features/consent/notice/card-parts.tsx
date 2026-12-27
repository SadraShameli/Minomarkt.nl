'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import { type PointerEvent, type ReactNode, useRef } from 'react';

import { Basket } from '~/components/drawings/basket';
import { Cookie } from '~/components/drawings/cookie';
import { CookieStacks } from '~/components/drawings/cookie-stacks';
import { Megaphone } from '~/components/drawings/megaphone';
import { hasReducedMotion } from '~/components/motion/reduced';
import type { MotionStyle } from '~/components/motion/timing';
import { Progress, ProgressValue } from '~/components/ui/progress';
import { cn } from '~/lib/utils';

import { type BEHIND, openingOf, poseBehind } from './pile';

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

const ROCK_EASING = 'cubic-bezier(0.45, 0, 0.3, 1)';
const ROCK_MS = 900;
const ROCK: Keyframe[] = [0, -10, 6, 0].map((degrees) => ({
    easing: ROCK_EASING,
    rotate: `${degrees}deg`,
}));

type SheetProps = {
    readonly isShown: boolean;
    readonly isSmallScreen: boolean;
    readonly order: number;
    readonly sheet: (typeof BEHIND)[number];
};

export function Sheet({ isShown, isSmallScreen, order, sheet }: SheetProps) {
    const { rotate, x, y } = poseBehind(sheet, isSmallScreen);
    const depth: MotionStyle = { '--depth': `${-sheet.depth}px` };
    const pose: MotionStyle = {
        ...openingOf(order),
        '--pose-rotate': `${rotate}deg`,
        '--pose-x': `${x}px`,
        '--pose-y': `${y}px`,
    };

    return (
        <div
            aria-hidden
            className="pointer-events-none absolute inset-0 [translate:calc(var(--lean-x,0)*var(--depth))_calc(var(--lean-y,0)*var(--depth))]"
            style={depth}
        >
            <div
                className={cn(
                    'absolute inset-0 origin-bottom overflow-clip rounded-[28px] bg-primary-100 shadow-card-pile transition-[opacity,rotate,translate] motion-reduce:transition-[opacity] desktop:rounded-2xl starting:[translate:none] starting:[rotate:none] starting:opacity-0',
                    isShown
                        ? '[translate:calc(var(--pose-x)*var(--forward))_var(--pose-y)] [rotate:calc(var(--pose-rotate)*var(--forward))]'
                        : 'opacity-0',
                )}
                style={pose}
            >
                <div
                    className={cn(
                        'absolute inset-0 bg-primary-400',
                        sheet.look,
                    )}
                />
            </div>
        </div>
    );
}

type WordsProps = {
    readonly children: ReactNode;
    readonly isCurrent: boolean;
    readonly isPassed: boolean;
    readonly label: string;
};

export function Words({ children, isCurrent, isPassed, label }: WordsProps) {
    return (
        <div
            aria-describedby={`${label}-text`}
            aria-labelledby={`${label}-title`}
            className={cn(
                'transition-[opacity,translate] [grid-area:1/1] motion-reduce:transition-[opacity]',
                isCurrent
                    ? 'delay-126 duration-174 ease-[cubic-bezier(0.33,1,0.68,1)]'
                    : 'opacity-0 duration-120 ease-[ease-in-out]',
                !isCurrent &&
                    (isPassed
                        ? '-translate-x-4.5 rtl:translate-x-4.5'
                        : 'translate-x-5.5 rtl:-translate-x-5.5'),
            )}
            data-current={isCurrent ? '' : undefined}
            inert={!isCurrent}
            role="group"
        >
            <div
                className={cn(
                    'flex h-full translate-x-(--card-drag) flex-col',
                    isCurrent &&
                        'transition-[translate] duration-250 ease-[ease-in-out] in-data-dragged:transition-none motion-reduce:transition-none',
                )}
            >
                {children}
            </div>
        </div>
    );
}

export function CardDrawing({ name }: { readonly name: CardName }) {
    const Drawing = DRAWINGS[name];
    const rocking = useRef<Animation | null>(null);

    const rock = ({ currentTarget, pointerType }: PointerEvent): void => {
        if (pointerType !== 'touch' && !hasReducedMotion()) {
            rocking.current?.cancel();
            rocking.current = currentTarget.animate(ROCK, ROCK_MS);
        }
    };
    const calmDown = ({ currentTarget }: PointerEvent): void => {
        if (rocking.current?.playState === 'running') {
            const { rotate } = getComputedStyle(currentTarget);
            rocking.current.cancel();
            rocking.current = currentTarget.animate(
                [{ easing: ROCK_EASING, rotate }, { rotate: '0deg' }],
                ROCK_MS,
            );
        }
    };

    return (
        <div
            className="h-full flex-none short:hidden [&_svg]:h-full [&_svg]:w-auto"
            onPointerEnter={rock}
            onPointerLeave={calmDown}
        >
            <Drawing />
        </div>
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
