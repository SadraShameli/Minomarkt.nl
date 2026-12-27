'use client';

import { choiceText } from '@minomarkt/shared/choices/choice-text';
import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { Button } from '~/components/ui/button';
import { Item } from '~/components/ui/item';
import { DishPhoto, PHOTO_SIZES } from '~/features/menu';
import { nameList } from '~/lib/name-list';
import { cn } from '~/lib/utils';

import { chosenAnswers, firstLostGroup } from './choice-state';
import {
    isStepDone,
    type PackagePart,
    type PackageState,
    type PackageStep,
} from './package-state';

const STEP =
    'grid h-full min-h-14 grid-cols-[var(--step-photo)_minmax(0,1fr)] gap-2 rounded-[17px] bg-primary-100 p-1.5 text-start leading-[1.2] transition-colors desktop:h-auto desktop:min-h-size-72-84 desktop:grid-cols-[var(--spacing-size-56-64)_minmax(0,1fr)] desktop:gap-space-12-14 desktop:rounded-corner-23-26 desktop:py-2 desktop:pe-space-16-18 desktop:ps-space-9-10';
const STEP_BUTTON =
    "w-full font-normal text-primary-950 hover:bg-primary-300 large-text:py-1.5 large-text:text-start [&_svg:not([class*='size-'])]:size-3/5 aria-[current]:bg-primary-950 aria-[current]:text-white aria-[current]:hover:bg-primary-950";
const ONLY_STEP =
    'bg-transparent desktop:min-h-size-56-64 desktop:bg-transparent desktop:py-0';
const NAME =
    'line-clamp-2 rtl:-mb-[0.16em] rtl:pb-[0.16em] text-[14px] leading-[1.2] font-bold wrap-break-word large-text:line-clamp-none desktop:line-clamp-none desktop:text-17-19';

const REST_ALLERGENS =
    "before:content-['('] after:content-[')'] desktop:mt-[3px] desktop:block desktop:text-14-15 desktop:leading-[1.25] desktop:before:content-none desktop:after:content-none desktop:first-letter:uppercase";

interface PackageStepsProps {
    readonly onStep: (index: number) => void;
    readonly state: PackageState;
}

export function nameWithPieces({ dish, item }: PackagePart): string {
    return `${item.pieces}×\u00A0${dish.name}`;
}

function allergensOf(
    { terms }: Pick<DishCard, 'terms'>,
    locale: Locale,
): string | null {
    const names = terms
        .filter(({ kind }) => kind === TermKind.Allergen)
        .map(({ name }) => name);
    return names.length > 0 ? nameList(names, locale) : null;
}

function RestAllergens({ dish }: Pick<PackagePart, 'dish'>) {
    const t = useTranslations('common.window');
    const names = allergensOf(dish, useLocale());
    return names === null ? null : (
        <>
            {' '}
            <span className={REST_ALLERGENS}>{t('allergens', { names })}</span>
        </>
    );
}

function answersIn(
    { dish, state }: PackageStep,
    isReached: boolean,
    locale: Locale,
): string | null {
    return isReached && firstLostGroup(dish, state) === null
        ? nameList(chosenAnswers(dish, state).map(choiceText), locale)
        : null;
}

function StepWords({
    isDone,
    isReached,
    step,
}: {
    readonly isDone: boolean;
    readonly isReached: boolean;
    readonly step: PackageStep;
}) {
    const t = useTranslations('common.window');
    const locale = useLocale();

    return (
        <>
            <span className="relative block">
                <DishPhoto
                    className="rounded-[12px] desktop:rounded-corner-16-18"
                    photo={step.dish.photo}
                    sizes={PHOTO_SIZES.packageWindowStep}
                />
                <span
                    aria-hidden
                    className={cn(
                        'absolute -end-1 -top-1 grid size-size-24-26 place-items-center rounded-full bg-primary-700 text-white transition-[scale] duration-350 ease-soft motion-reduce:transition-none desktop:-end-2.5',
                        !isDone && 'scale-0',
                    )}
                >
                    <Check className="size-size-16-18 [stroke-width:3]" />
                </span>
            </span>
            <span className="min-w-0">
                <span className={NAME}>{nameWithPieces(step)}</span>
                <span className="mt-[3px] block text-14-15 max-desktop:sr-only">
                    {answersIn(step, isReached, locale) ?? t('chooseStep')}
                </span>
                {isDone && <span className="sr-only">, {t('done')}</span>}
            </span>
        </>
    );
}

export function PackageSteps({ onStep, state }: PackageStepsProps) {
    const row = useRef<HTMLOListElement>(null);
    const { current, reached, steps } = state;
    const isOnly = steps.length === 1;

    useEffect(() => {
        const step = row.current?.children[current];
        if (!row.current || !step) {
            return;
        }
        const place = step.getBoundingClientRect();
        const view = row.current.getBoundingClientRect();
        row.current.scrollBy({
            behavior: hasReducedMotion() ? 'instant' : 'smooth',
            left: place.left + place.width / 2 - view.left - view.width / 2,
        });
    }, [current]);

    return (
        <ol
            className={cn(
                'relative -mx-(--window-pad) mt-1.5 grid scroll-px-(--window-pad) [scrollbar-width:none] auto-cols-fr grid-flow-col gap-2 overflow-x-auto overscroll-x-contain px-(--window-pad) py-1 [--step-photo:44px] has-[>:nth-child(3)]:auto-cols-[max(164px,48%)] max-[350px]:[--step-photo:36px] desktop:mx-0 desktop:mt-space-18-22 desktop:grid-flow-row desktop:grid-cols-[minmax(0,1fr)] desktop:overflow-visible desktop:p-0 low:mt-3.5 large-text:grid-flow-row large-text:grid-cols-[minmax(0,1fr)]',
                isOnly && 'max-desktop:hidden',
            )}
            ref={row}
        >
            {steps.map((step, index) => {
                const words = (
                    <StepWords
                        isDone={isStepDone(state, index)}
                        isReached={index <= reached}
                        step={step}
                    />
                );
                return (
                    <li key={step.item.id}>
                        {isOnly ? (
                            <Item className={cn(STEP, ONLY_STEP)}>{words}</Item>
                        ) : (
                            <Button
                                aria-current={
                                    index === current ? 'step' : undefined
                                }
                                className={cn(STEP, STEP_BUTTON)}
                                onClick={() => {
                                    onStep(index);
                                }}
                                size="none"
                                variant="plain"
                            >
                                {words}
                            </Button>
                        )}
                    </li>
                );
            })}
        </ol>
    );
}

export function PackageRest({
    parts,
}: {
    readonly parts: readonly PackagePart[];
}) {
    const t = useTranslations('common.window');
    if (parts.length === 0) {
        return null;
    }

    return (
        <div className="mt-2.5 desktop:mt-space-12-14 desktop:border-t-2 desktop:border-primary-300 desktop:pt-space-12-14">
            <p className="inline desktop:sr-only">{t('alsoInside')}</p>{' '}
            <ul className="inline desktop:grid desktop:gap-2">
                {parts.map((part) => (
                    <li
                        className="inline not-last:after:content-[',_'] desktop:grid desktop:min-h-size-56-64 desktop:grid-cols-[var(--spacing-size-56-64)_minmax(0,1fr)] desktop:items-center desktop:gap-space-12-14 desktop:px-space-9-10 desktop:not-last:after:content-none max-desktop:rtl:not-last:after:content-['،_']"
                        key={part.item.id}
                    >
                        <DishPhoto
                            className="w-size-44-52 justify-self-center rounded-corner-14-16 max-desktop:hidden"
                            photo={part.dish.photo}
                            sizes={PHOTO_SIZES.packageWindowRest}
                        />
                        <span>
                            <span className="font-bold desktop:text-17-19 desktop:leading-[1.2]">
                                {nameWithPieces(part)}
                            </span>
                            <RestAllergens dish={part.dish} />
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
