'use client';

import { isolated } from '@minomarkt/shared/isolated';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useInView } from 'motion/react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import {
    Carousel,
    type CarouselApi,
    CarouselContent,
    CarouselItem,
} from '~/components/ui/carousel';
import { designPagePath } from '~/features/menu-designs/files/design-page';
import { forwardOf } from '~/lib/i18n/forward';
import { cn } from '~/lib/utils';

import { useBoard } from './board-context';
import {
    addAllText,
    countOf,
    kindsText,
    oneText,
    useBoardWords,
} from './board-words';
import { CURRENT_SCREEN, flyToReceipt } from './fly-to-receipt';
import { RoundButton } from './round-button';
import { ScreenMark, ScreenPreview } from './screen-preview';
import { type BoardDesign, type BoardScreen, isWide } from './screens';

const NEAR = '900px 0px';
const STEPS: ReadonlyMap<string, number> = new Map([
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
]);

const CARD =
    'min-w-0 gap-0 rounded-[21px] bg-primary-100 p-[11px] transition-[background-color,box-shadow,color] duration-250 desktop:data-[size=default]:rounded-[26px] desktop:data-[size=default]:p-3.5';
const LYING =
    'grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] grid-rows-[1fr_auto_auto_1fr] gap-x-space-23-28 py-space-16-18 pe-space-18-22 ps-space-16-18 desktop:data-[size=default]:py-space-16-18 desktop:data-[size=default]:pe-space-18-22 desktop:data-[size=default]:ps-space-16-18';
const PART_CHOSEN = 'inset-ring-3 inset-ring-primary-700';
const WHOLE_CHOSEN = 'bg-primary-950 text-white focus-on-dark';
const FILM =
    '[&_[data-slot=carousel-content]]:mx-0 [&_[data-slot=carousel-content]]:rounded-corner-10-12 [&_[data-slot=carousel-content]]:px-0';

function useCarouselPlace(api: CarouselApi): number {
    const [index, setIndex] = useState(0);

    useEffect(() => {
        if (!api) {
            return;
        }
        const follow = (): void => setIndex(api.selectedScrollSnap());
        api.on('select', follow).on('reInit', follow);

        return () => {
            api.off('select', follow).off('reInit', follow);
        };
    }, [api]);

    return index;
}

export function DesignCard({
    design,
    isLying,
}: {
    readonly design: BoardDesign;
    readonly isLying: boolean;
}) {
    const words = useBoardWords();
    const { locale, t } = words;
    const { actions, board, theme } = useBoard();
    const card = useRef<HTMLDivElement>(null);
    const film = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const [api, setApi] = useState<CarouselApi>();
    const isNear = useInView(card, { margin: NEAR, once: true });
    const { format, name, screens } = design;
    const spokenName = { design: isolated(name, locale) };
    const last = screens.length - 1;
    const index = Math.min(useCarouselPlace(api), last);
    const isSteered = useRef(false);

    useEffect(() => {
        if (isSteered.current) {
            isSteered.current = false;
            film.current
                ?.querySelector<HTMLElement>(`[${CURRENT_SCREEN}]`)
                ?.focus({ preventScroll: true });
        }
    }, [index]);

    const current = screens[index];
    if (current === undefined) {
        return null;
    }
    const isChosen = ({ id }: BoardScreen): boolean => board.chosenIds.has(id);
    const chosenCount = screens.filter(isChosen).length;
    const isWhole = chosenCount === screens.length;
    const isCurrentChosen = isChosen(current);

    const go = (step: number): number => {
        const next = Math.min(last, Math.max(0, index + step));
        api?.scrollTo(next, hasReducedMotion());

        return next;
    };
    const steer = (event: KeyboardEvent): void => {
        const step = STEPS.get(event.key);
        if (step === undefined) {
            return;
        }
        event.preventDefault();
        isSteered.current = go(step * forwardOf(locale)) !== index;
    };
    const add = (added: readonly BoardScreen[]): void => {
        flyToReceipt(card.current);
        actions.add(added);
    };

    return (
        <Enter
            aria-labelledby={titleId}
            className={cn(
                CARD,
                isLying && LYING,
                chosenCount > 0 && !isWhole && PART_CHOSEN,
                isWhole && WHOLE_CHOSEN,
            )}
            data-design={design.address}
            effect={EntranceEffect.Card}
            ref={card}
            render={<Card role="article" />}
        >
            <header
                className={cn(
                    'mx-1 mt-0.5 mb-space-9-10 desktop:mb-3',
                    isLying && 'col-start-2 row-start-2 mt-0',
                )}
            >
                <h3
                    className="text-[23px] leading-[1.1] font-extrabold tracking-[-0.02em] desktop:text-[27px]"
                    id={titleId}
                >
                    {name}
                    {isWhole && (
                        <span className="ms-space-8-9 inline-grid size-size-24-26 place-items-center rounded-full bg-white align-[-3px] text-primary-950 [&>svg]:size-size-14-16 [&>svg]:[stroke-width:3]">
                            <Check />
                            <span className="sr-only">{t('onReceipt')}</span>
                        </span>
                    )}
                </h3>
                <p className="mt-1.25 text-[16.5px] leading-tight">
                    {t.rich('size', {
                        count: countOf(screens, words),
                        part: (part) => (
                            <span className="inline-block whitespace-nowrap">
                                {part}
                            </span>
                        ),
                        size: t(`sizes.${design.size}`),
                    })}
                </p>
            </header>
            <Carousel
                aria-label={name}
                className={cn(
                    FILM,
                    isLying && 'col-start-1 row-start-1 row-end-5',
                )}
                onKeyDownCapture={steer}
                ref={film}
                setApi={setApi}
            >
                <CarouselContent className="gap-0 desktop:gap-0">
                    {screens.map((screen, position) => (
                        <CarouselItem
                            className="flex basis-full items-end justify-center"
                            key={screen.id}
                        >
                            <a
                                className={cn(
                                    'relative block w-full cursor-zoom-in overflow-hidden rounded-[10px] after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:border-transparent focus-visible:rounded-[10px] focus-visible:-outline-offset-4',
                                    format.page !== null &&
                                        !isWide(format) &&
                                        'w-[76%]',
                                    isWhole && 'after:border-primary-700',
                                )}
                                draggable={false}
                                inert={position !== index}
                                href={designPagePath({
                                    address: design.address,
                                    locale,
                                    screens: [screen.key],
                                    theme,
                                })}
                                target="_blank"
                                {...{
                                    [CURRENT_SCREEN]:
                                        position === index ? '' : undefined,
                                }}
                            >
                                <span className="sr-only">
                                    {t('view', { screen: screen.name })}
                                </span>
                                <ScreenPreview
                                    isShown={
                                        isNear &&
                                        Math.abs(position - index) <= 1
                                    }
                                    screen={screen}
                                />
                                <ScreenMark screen={screen} />
                            </a>
                        </CarouselItem>
                    ))}
                </CarouselContent>
            </Carousel>
            <div
                className={cn(
                    'flex flex-1 flex-col',
                    isLying && 'col-start-2 row-start-3',
                )}
            >
                {last > 0 && (
                    <>
                        <div className="mt-space-9-10 flex items-center justify-between gap-2 text-center leading-[1.2]">
                            <RoundButton
                                className={cn(
                                    isWhole &&
                                        'disabled:bg-primary-900 disabled:text-white',
                                )}
                                disabled={index === 0}
                                icon={ArrowLeft}
                                label={t('previous', spokenName)}
                                onClick={() => go(-1)}
                            />
                            <p
                                aria-live="polite"
                                className="grid min-h-10 min-w-0 flex-1 content-center"
                            >
                                <strong className="text-16-17 font-extrabold tabular-nums">
                                    {t('position', {
                                        count: current.total,
                                        place: current.position,
                                    })}
                                </strong>
                                <span className="truncate text-15-16">
                                    {current.title}
                                </span>
                            </p>
                            <RoundButton
                                className={cn(
                                    isWhole &&
                                        'disabled:bg-primary-900 disabled:text-white',
                                )}
                                disabled={index === last}
                                icon={ArrowRight}
                                label={t('next', spokenName)}
                                onClick={() => go(1)}
                            />
                        </div>
                        <div
                            aria-hidden
                            className="mx-1 mt-space-9-10 mb-1 flex gap-1.25"
                        >
                            {screens.map((screen, position) => (
                                <span
                                    className={cn(
                                        'h-1.5 flex-1 rounded-[9px] bg-primary-300 transition-colors',
                                        isChosen(screen) && 'bg-primary-700',
                                        isWhole && 'bg-primary-400',
                                        position === index &&
                                            'ring-2 ring-primary-950 ring-offset-2 ring-offset-primary-100',
                                        position === index &&
                                            isWhole &&
                                            'ring-white ring-offset-primary-950',
                                    )}
                                    key={screen.id}
                                />
                            ))}
                        </div>
                    </>
                )}
                <p className="mx-1 mt-space-9-10 text-14-15 leading-[1.35] text-pretty">
                    {kindsText(design, words)}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-x-space-16-18 gap-y-1 pt-space-12-14">
                    <Button
                        className={cn(
                            'h-auto min-h-size-44-48 shrink px-space-16-20 py-1.5 text-center leading-[1.15] whitespace-normal',
                            isWhole && 'hover:bg-primary-200',
                        )}
                        onClick={() =>
                            isWhole
                                ? actions.remove(screens, name)
                                : add(screens)
                        }
                        size="sm"
                        variant={isWhole ? 'outline' : 'secondary'}
                    >
                        {isWhole ? t('remove.all') : addAllText(design, words)}
                    </Button>
                    {last > 0 && (
                        <Button
                            className="text-16-17"
                            onClick={() =>
                                isCurrentChosen
                                    ? actions.remove([current], current.name)
                                    : add([current])
                            }
                            size="link"
                            variant="link"
                        >
                            <span className="link-line">
                                {oneText(design, isCurrentChosen, words)}
                            </span>
                        </Button>
                    )}
                </div>
            </div>
        </Enter>
    );
}
