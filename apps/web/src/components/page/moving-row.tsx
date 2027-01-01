'use client';

import { Children, type ReactElement, type ReactNode, useState } from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import {
    Carousel,
    type CarouselApi,
    CarouselContent,
    CarouselItem,
    useCarousel,
} from '~/components/ui/carousel';
import { unbroken } from '~/lib/unbroken';
import { useTrackpad } from '~/lib/use-trackpad';
import { cn } from '~/lib/utils';

import { ArrowLink, type PageLink } from './arrow-link';
import { PLAIN_CARD } from './plain-card';
import { StepButtons, type StepNames } from './step-buttons';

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
    useTrackpad(api?.rootNode(), {
        canStep: () => api !== undefined && api.scrollSnapList().length > 1,
        onStep: (step) => {
            if (step > 0) {
                api?.scrollNext(hasReducedMotion());
            } else {
                api?.scrollPrev(hasReducedMotion());
            }
        },
    });

    return (
        <Carousel aria-label={label} className={className} setApi={setApi}>
            <div className="flex items-center justify-between gap-4 desktop:gap-space-26-32 large-text:flex-wrap">
                <div className="min-w-0 large-text:flex-[1_0_100%]">
                    {heading}
                </div>
                <RowButtons className={buttonsClassName} names={names} />
            </div>
            {text && (
                <p
                    className={cn(
                        'mt-3 max-w-[34em] text-pretty desktop:mt-5 desktop:text-[20px]',
                        textClassName,
                    )}
                >
                    {unbroken(text)}
                </p>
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
                <div className={cn('mt-space-14-16', linkClassName)}>
                    <ArrowLink link={link} />
                </div>
            )}
        </Carousel>
    );
}
