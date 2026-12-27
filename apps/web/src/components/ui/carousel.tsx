'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import useEmblaCarousel, {
    type UseEmblaCarouselType,
} from 'embla-carousel-react';
import * as React from 'react';

import { Icon, IconName } from '~/components/icons';
import { hasReducedMotion } from '~/components/motion/reduced';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

type CarouselApi = UseEmblaCarouselType[1];
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>;
type CarouselOptions = UseCarouselParameters[0];
type CarouselPlugin = UseCarouselParameters[1];

type CarouselProps = {
    opts?: CarouselOptions;
    plugins?: CarouselPlugin;
    orientation?: 'horizontal' | 'vertical';
    setApi?: (api: CarouselApi) => void;
};

type CarouselContextProps = {
    carouselRef: ReturnType<typeof useEmblaCarousel>[0];
    api: ReturnType<typeof useEmblaCarousel>[1];
    scrollPrev: () => void;
    scrollNext: () => void;
    canScrollPrev: boolean;
    canScrollNext: boolean;
    isFitting: boolean;
} & CarouselProps;

const CarouselContext = React.createContext<CarouselContextProps | null>(null);

function useCarousel() {
    const context = React.useContext(CarouselContext);

    if (!context) {
        throw new Error('useCarousel must be used within a <Carousel />');
    }

    return context;
}

function Carousel({
    orientation = 'horizontal',
    opts,
    setApi,
    plugins,
    className,
    children,
    ...props
}: React.ComponentProps<'div'> & CarouselProps) {
    const [carouselRef, api] = useEmblaCarousel(
        {
            align: 'start',
            ...opts,
            axis: orientation === 'horizontal' ? 'x' : 'y',
        },
        plugins,
    );
    const [canScrollPrev, setCanScrollPrev] = React.useState(false);
    const [canScrollNext, setCanScrollNext] = React.useState(true);
    const [isFitting, setIsFitting] = React.useState(false);

    const onSelect = React.useCallback((api: CarouselApi) => {
        if (!api) return;
        setCanScrollPrev(api.canScrollPrev());
        setCanScrollNext(api.canScrollNext());
        setIsFitting(api.scrollSnapList().length < 2);
    }, []);

    const scrollPrev = React.useCallback(() => {
        api?.scrollPrev(hasReducedMotion());
    }, [api]);

    const scrollNext = React.useCallback(() => {
        api?.scrollNext(hasReducedMotion());
    }, [api]);

    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                scrollPrev();
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                scrollNext();
            }
        },
        [scrollPrev, scrollNext],
    );

    React.useEffect(() => {
        if (!api || !setApi) return;
        setApi(api);
    }, [api, setApi]);

    React.useEffect(() => {
        if (!api) return;
        onSelect(api);
        api.on('reInit', onSelect);
        api.on('select', onSelect);

        return () => {
            api.off('reInit', onSelect);
            api.off('select', onSelect);
        };
    }, [api, onSelect]);

    return (
        <CarouselContext.Provider
            value={{
                carouselRef,
                api: api,
                opts,
                orientation:
                    orientation ||
                    (opts?.axis === 'y' ? 'vertical' : 'horizontal'),
                scrollPrev,
                scrollNext,
                canScrollPrev,
                canScrollNext,
                isFitting,
            }}
        >
            <div
                onKeyDownCapture={handleKeyDown}
                className={cn('relative', className)}
                role="region"
                aria-roledescription="carrousel"
                data-slot="carousel"
                {...props}
            >
                {children}
            </div>
        </CarouselContext.Provider>
    );
}

function CarouselContent({
    className,
    render,
    ...props
}: useRender.ComponentProps<'div'>) {
    const { carouselRef, orientation } = useCarousel();
    const track = useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                className: cn(
                    'flex gap-3 desktop:gap-4',
                    orientation === 'vertical' && 'flex-col',
                    className,
                ),
            },
            props,
        ),
        render,
    });

    return (
        <div
            ref={carouselRef}
            className={cn(
                'no-scrollbar overflow-hidden noscript:overflow-auto',
                orientation === 'horizontal' && '-mx-gutter px-gutter',
            )}
            data-slot="carousel-content"
        >
            {track}
        </div>
    );
}

function CarouselItem({
    className,
    render,
    ...props
}: useRender.ComponentProps<'div'>) {
    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                'aria-roledescription': 'dia',
                className: cn('min-w-0 flex-none', className),
                role: 'group',
            },
            props,
        ),
        render,
        state: {
            slot: 'carousel-item',
        },
    });
}

function CarouselPrevious({
    className,
    variant = 'step',
    size = 'icon',
    ...props
}: React.ComponentProps<typeof Button>) {
    const { orientation, scrollPrev, canScrollPrev, isFitting } = useCarousel();

    return (
        <Button
            data-slot="carousel-previous"
            aria-label="Vorige"
            variant={variant}
            size={size}
            className={cn(
                'touch-manipulation noscript:hidden',
                orientation === 'vertical' && 'rotate-90',
                isFitting && 'hidden',
                className,
            )}
            disabled={!canScrollPrev}
            onClick={scrollPrev}
            {...props}
        >
            <Icon name={IconName.Previous} />
        </Button>
    );
}

function CarouselNext({
    className,
    variant = 'step',
    size = 'icon',
    ...props
}: React.ComponentProps<typeof Button>) {
    const { orientation, scrollNext, canScrollNext, isFitting } = useCarousel();

    return (
        <Button
            data-slot="carousel-next"
            aria-label="Volgende"
            variant={variant}
            size={size}
            className={cn(
                'touch-manipulation noscript:hidden',
                orientation === 'vertical' && 'rotate-90',
                isFitting && 'hidden',
                className,
            )}
            disabled={!canScrollNext}
            onClick={scrollNext}
            {...props}
        >
            <Icon name={IconName.Next} />
        </Button>
    );
}

export {
    type CarouselApi,
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselPrevious,
    CarouselNext,
    useCarousel,
};
