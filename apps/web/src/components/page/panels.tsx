import type { ComponentProps } from 'react';

import { cn } from '~/lib/utils';

import { PanelRoom } from './panel-room';

export const PanelTone = {
    Dark: 'dark',
    Light: 'light',
    Sand: 'sand',
    Terra: 'terra',
    Warm: 'warm',
    White: 'white',
} as const;

export type PanelTone = (typeof PanelTone)[keyof typeof PanelTone];

const TONES: Readonly<Record<PanelTone, string>> = {
    [PanelTone.Dark]:
        'text-white focus-on-dark [--panel-color:var(--color-primary-950)] [--step-disabled:var(--color-primary-950)]',
    [PanelTone.Light]:
        '[--panel-color:var(--color-primary-100)] [--step-disabled:var(--color-white)]',
    [PanelTone.Sand]:
        '[--panel-color:var(--color-primary-200)] [--step-disabled:var(--color-white)] last:[--panel-color:var(--color-primary-100)] has-[+[hidden]:last-child]:[--panel-color:var(--color-primary-100)] [[data-tone=light]+&]:last:[--panel-color:var(--color-white)] [[data-tone=light]+&]:last:[--step-disabled:var(--color-primary-100)]',
    [PanelTone.Terra]:
        'text-white focus-on-dark [--panel-color:var(--color-primary-700)] [--step-disabled:var(--color-primary-400)]',
    [PanelTone.Warm]:
        '[--panel-color:var(--color-primary-300)] [--step-disabled:var(--color-white)]',
    [PanelTone.White]:
        '[--panel-color:var(--color-white)] [--step-disabled:var(--color-primary-100)]',
};

const LIES_OVER_THE_NEXT =
    'nth-1:z-10 nth-2:z-9 nth-3:z-8 nth-4:z-7 nth-5:z-6 nth-6:z-5 nth-7:z-4 nth-8:z-3 nth-9:z-2 nth-10:z-1';

const TALL =
    'min-h-[min(100svh-var(--panel-peek),1050px)] desktop:[@media(min-height:1101px)]:min-h-[min(100svh-var(--panel-peek),930px)]';

export const LAST_PANEL_COLOR = [
    '[--last-panel:var(--color-white)]',
    '[:has([data-slot=panels]>[data-tone=dark]:last-child)~&]:[--last-panel:var(--color-primary-950)]',
    '[:has([data-slot=panels]>[data-tone=light]:last-child)~&]:[--last-panel:var(--color-primary-100)]',
    '[:has([data-slot=panels]>[data-tone=sand]:last-child)~&]:[--last-panel:var(--color-primary-100)]',
    '[:has([data-slot=panels]>[data-tone=warm]:last-child)~&]:[--last-panel:var(--color-primary-300)]',
    '[:has([data-slot=panels]>[data-tone=terra]:last-child)~&]:[--last-panel:var(--color-primary-700)]',
    '[:has([data-slot=panels]>[data-tone=light]+[data-tone=sand]:last-child)~&]:[--last-panel:var(--color-white)]',
].join(' ');

export const FIRST_PANEL_COLOR = [
    'has-[[data-panels-shown]>[data-tone=dark]:first-child]:bg-primary-950',
    'has-[[data-panels-shown]>[data-tone=light]:first-child]:bg-primary-100',
    'has-[[data-panels-shown]>[data-tone=sand]:first-child:not(:last-child)]:bg-primary-200',
    'has-[[data-panels-shown]>[data-tone=sand]:only-child]:bg-primary-100',
    'has-[[data-panels-shown]>[data-tone=terra]:first-child]:bg-primary-700',
    'has-[[data-panels-shown]>[data-tone=warm]:first-child]:bg-primary-300',
].join(' ');

export function Panels({ className, ...props }: ComponentProps<'div'>) {
    return (
        <PanelRoom
            className={cn(
                '[--panel-peek:20px] desktop:[--panel-peek:30px]',
                className,
            )}
            {...props}
        />
    );
}

export interface PanelProps extends ComponentProps<'section'> {
    readonly isTall?: boolean;
    readonly tone?: PanelTone | undefined;
}

export function Panel({
    className,
    isTall = false,
    tone = PanelTone.White,
    ...props
}: PanelProps) {
    return (
        <section
            className={cn(
                'relative -mt-(--radius-panel) scroll-mt-7 rounded-b-panel bg-(--panel-color) px-gutter pt-[calc(var(--spacing-panel)+var(--radius-panel))] pb-panel first:mt-0 first:pt-[97px] last:rounded-none last:pb-[calc(var(--spacing-panel)-var(--radius-panel))] desktop:scroll-mt-0 desktop:first:pt-[148px]',
                LIES_OVER_THE_NEXT,
                isTall && [
                    TALL,
                    'last:[--panel-peek:calc(var(--radius-panel)+30px)]',
                ],
                TONES[tone],
                className,
            )}
            data-tone={tone}
            {...props}
        />
    );
}
