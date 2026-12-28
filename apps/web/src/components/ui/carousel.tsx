'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import useEmblaCarousel, {
    type UseEmblaCarouselType,
} from 'embla-carousel-react';
import { useLocale, useTranslations } from 'next-intl';
import * as React from 'react';

import { hasReducedMotion } from '~/components/motion/reduced';
import { forwardOf } from '~/lib/i18n/forward';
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
    const t = useTranslations('common.carousel');
    const forward = forwardOf(useLocale());
    const [carouselRef, api] = useEmblaCarousel(
        {
            align: 'start',
            direction: forward === 1 ? 'ltr' : 'rtl',
            ...opts,
            axis: orientation === 'horizontal' ? 'x' : 'y',
        },
        plugins,
    );
    const follow = React.useCallback(
        (change: () => void) => {
            api?.on('reInit', change);
            api?.on('select', change);

            return () => {
                api?.off('reInit', change);
                api?.off('select', change);
            };
        },
        [api],
    );
    const canScrollPrev = React.useSyncExternalStore(
        follow,
        () => api?.canScrollPrev() ?? false,
        () => false,
    );
    const canScrollNext = React.useSyncExternalStore(
        follow,
        () => api?.canScrollNext() ?? true,
        () => true,
    );
    const isFitting = React.useSyncExternalStore(
        follow,
        () => api !== undefined && api.scrollSnapList().length < 2,
        () => false,
    );

    const scrollPrev = React.useCallback(() => {
        api?.scrollPrev(hasReducedMotion());
    }, [api]);

    const scrollNext = React.useCallback(() => {
        api?.scrollNext(hasReducedMotion());
    }, [api]);

    const handleKeyDown = React.useCallback(
        (event: React.KeyboardEvent<HTMLDivElement>) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') {
                return;
            }
            event.preventDefault();
            if ((event.key === 'ArrowRight') === (forward === 1)) {
                scrollNext();
            } else {
                scrollPrev();
            }
        },
        [forward, scrollPrev, scrollNext],
    );

    React.useEffect(() => {
        if (!api || !setApi) return;
        setApi(api);
    }, [api, setApi]);

    return (
        <CarouselContext.Provider
            value={{
                carouselRef,
                api: api,
                opts,
                orientation,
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
                aria-roledescription={t('label')}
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
                'relative -mb-1.5 no-scrollbar overflow-hidden pb-1.5 noscript:overflow-auto',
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
    const t = useTranslations('common.carousel');

    return useRender({
        defaultTagName: 'div',
        props: mergeProps<'div'>(
            {
                'aria-roledescription': t('slide'),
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

export {
    type CarouselApi,
    Carousel,
    CarouselContent,
    CarouselItem,
    useCarousel,
};
