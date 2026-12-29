'use client';

import { useLocale } from 'next-intl';
import {
    Children,
    type ReactElement,
    type ReactNode,
    useEffect,
    useState,
} from 'react';

import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { hasReducedMotion } from '~/components/motion/reduced';
import {
    Carousel,
    type CarouselApi,
    CarouselContent,
    CarouselItem,
    useCarousel,
} from '~/components/ui/carousel';
import { forwardOf } from '~/lib/i18n/forward';
import { unbroken } from '~/lib/unbroken';
import { cn } from '~/lib/utils';

import { ArrowLink, type PageLink } from './arrow-link';
import { StepButtons, type StepNames } from './step-buttons';

const CARD_PUSH = 60;
const NEXT_CARD_PUSH = 260;
const QUIET = 160;

export function useTrackpad(api: CarouselApi): void {
    const forward = forwardOf(useLocale());

    useEffect(() => {
        if (!api) {
            return undefined;
        }
        const row = api.rootNode();
        let pushed = 0;
        let needed = CARD_PUSH;
        let rest = 0;
        const move = (event: WheelEvent) => {
            const { deltaX, deltaY } = event;
            const isSideways = Math.abs(deltaX) > Math.abs(deltaY);
            if (!isSideways || api.scrollSnapList().length < 2) {
                return;
            }
            event.preventDefault();
            window.clearTimeout(rest);
            rest = window.setTimeout(() => {
                pushed = 0;
                needed = CARD_PUSH;
            }, QUIET);
            pushed += deltaX * forward;
            if (Math.abs(pushed) < needed) {
                return;
            }
            if (pushed > 0) {
                api.scrollNext(hasReducedMotion());
            } else {
                api.scrollPrev(hasReducedMotion());
            }
            pushed = 0;
            needed = NEXT_CARD_PUSH;
        };
        row.addEventListener('wheel', move, { passive: false });
        return () => {
            window.clearTimeout(rest);
            row.removeEventListener('wheel', move);
        };
    }, [api, forward]);
}

export function RowButtons({
    className,
    names,
}: {
    readonly className?: string | undefined;
    readonly names: StepNames;
}) {
    const { canScrollNext, canScrollPrev, isFitting, scrollNext, scrollPrev } =
        useCarousel();

    return (
        <StepButtons
            className={cn('ms-auto', isFitting && 'hidden', className)}
            hasNext={canScrollNext}
            hasPrevious={canScrollPrev}
            names={names}
            onNext={scrollNext}
            onPrevious={scrollPrev}
        />
    );
}

export const PLAIN_CARD = {
    'aria-roledescription': undefined,
    role: undefined,
};

export interface MovingRowProps {
    readonly buttonsClassName?: string;
    readonly card?: ReactElement;
    readonly cardClassName?: string | undefined;
    readonly children: ReactNode;
    readonly className?: string | undefined;
    readonly heading: ReactNode;
    readonly label: string;
    readonly link?: PageLink | undefined;
    readonly linkClassName?: string | undefined;
    readonly names: StepNames;
    readonly text?: string | undefined;
    readonly textClassName?: string | undefined;
    readonly trackClassName?: string;
}

export function MovingRow({
    buttonsClassName,
    card = <li />,
    cardClassName,
    children,
    className,
    heading,
    label,
    link,
    linkClassName,
    names,
    text,
    textClassName,
    trackClassName,
}: MovingRowProps) {
    const [api, setApi] = useState<CarouselApi>();
    useTrackpad(api);

    return (
        <Carousel aria-label={label} className={className} setApi={setApi}>
            <div className="flex items-center justify-between gap-4 desktop:gap-space-26-32 large-text:flex-wrap">
                <div className="min-w-0 large-text:flex-[1_0_100%]">
                    {heading}
                </div>
                <RowButtons className={buttonsClassName} names={names} />
            </div>
            {text && (
                <Enter
                    className={cn(
                        'mt-3 max-w-[34em] text-pretty desktop:mt-5 desktop:text-[20px]',
                        textClassName,
                    )}
                    effect={EntranceEffect.Rise}
                    render={<p />}
                >
                    {unbroken(text)}
                </Enter>
            )}
            <CarouselContent
                className={cn(
                    'mt-5 desktop:mt-6 desktop:gap-5 short:mt-4',
                    trackClassName,
                )}
                render={<ul aria-label={label} />}
            >
                {Children.map(children, (content) => (
                    <CarouselItem
                        {...PLAIN_CARD}
                        className={cardClassName}
                        render={card}
                    >
                        {content}
                    </CarouselItem>
                ))}
            </CarouselContent>
            {link && (
                <Enter
                    className={cn('mt-space-14-16', linkClassName)}
                    effect={EntranceEffect.Rise}
                >
                    <ArrowLink link={link} />
                </Enter>
            )}
        </Carousel>
    );
}
