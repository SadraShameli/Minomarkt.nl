'use client';

import { ConsentKind } from '@minomarkt/shared/values/people';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Basket } from '~/components/drawings/basket';
import { Cookie } from '~/components/drawings/cookie';
import { CookieStacks } from '~/components/drawings/cookie-stacks';
import { Megaphone } from '~/components/drawings/megaphone';
import { Progress, ProgressValue } from '~/components/ui/progress';
import { cn } from '~/lib/utils';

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

type WordsProps = {
    readonly children: ReactNode;
    readonly isCurrent: boolean;
    readonly label: string;
};

export function Words({ children, isCurrent, label }: WordsProps) {
    return (
        <div
            aria-describedby={`${label}-text`}
            aria-labelledby={`${label}-title`}
            className={cn(
                'flex h-full flex-col [grid-area:1/1]',
                !isCurrent && 'invisible contain-size',
            )}
            data-current={isCurrent ? '' : undefined}
            inert={!isCurrent}
            role="group"
        >
            {children}
        </div>
    );
}

export function CardDrawing({ name }: { readonly name: CardName }) {
    const Drawing = DRAWINGS[name];

    return (
        <div className="h-full flex-none short:hidden [&_svg]:h-full [&_svg]:w-auto">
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
