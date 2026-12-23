import type { Swiper as SwiperSlider, SwiperOptions } from 'swiper/types';

import { pageSpan, RowShift, type ShiftingRow } from '~/scripts/moving-row';
import {
    MOTION_QUERY,
    SwiperLayout,
    SwiperLoader,
    whenNearViewport,
} from '~/scripts/utils';

interface SliderConfig {
    selector: string;
    delayRange?: [number, number];
    followsScroll?: boolean;
    options?: SwiperOptions;
}

const CATALOG_SLIDER_OPTIONS: SwiperOptions = {
    autoplay: false,
    loop: false,
    watchOverflow: true,
};

const SLIDERS: SliderConfig[] = [
    {
        selector: '[data-mino-product-selection]',
        followsScroll: true,
        options: CATALOG_SLIDER_OPTIONS,
    },
    {
        selector: '[data-mino-bundle-slider]',
        followsScroll: true,
        options: CATALOG_SLIDER_OPTIONS,
    },
    {
        selector: '.mino-slider-logo .swiper',
        delayRange: [1200, 2500],
        options: {
            speed: 600,
            effect: 'slide',
            autoplay: {
                disableOnInteraction: false,
                pauseOnMouseEnter: true,
            },
        },
    },
    {
        selector: '.mino-slider-featured .swiper',
        delayRange: [2500, 5000],
    },
    {
        selector: '.mino-slider-quote .swiper',
        delayRange: [2500, 5000],
    },
    {
        selector: '.mino-testimonial__content .swiper',
        delayRange: [2500, 5000],
    },
    {
        selector: '.mino-slider-media .swiper',
        delayRange: [2500, 5000],
    },
];

class SwiperRow implements ShiftingRow {
    public constructor(
        public readonly element: HTMLElement,
        private readonly swiper: SwiperSlider,
    ) {}

    public get reach(): number {
        return this.swiper.minTranslate() - this.swiper.maxTranslate();
    }

    public get position(): number {
        return this.swiper.minTranslate() - this.swiper.translate;
    }

    public set position(position: number) {
        if (this.reach > 0) {
            this.swiper.setProgress(position / this.reach, 0);
        }
    }
}

function randomDelay(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function initSlider(
    slider: HTMLElement,
    config: SliderConfig,
): Promise<void> {
    const slideCount = slider.querySelectorAll('.swiper-slide').length;
    if (slideCount < 1) {
        return;
    }
    const { Swiper, Autoplay, Navigation } = await SwiperLoader.load();

    const { autoplay, ...rest } = config.options ?? {};

    const swiper = new Swiper(slider, {
        modules: [Navigation, Autoplay],
        loop: slideCount > 1,
        ...rest,
        slidesPerView: 'auto',
        on: {
            beforeInit: SwiperLayout.initialize,
            beforeResize: SwiperLayout.synchronize,
        },
        autoplay:
            autoplay === false || !config.delayRange
                ? false
                : {
                      disableOnInteraction: false,
                      ...(typeof autoplay === 'object' ? autoplay : {}),
                      delay: randomDelay(
                          config.delayRange[0],
                          config.delayRange[1],
                      ),
                  },
        navigation: {
            nextEl: slider.querySelector<HTMLElement>('.js-swiper-button-next'),
            prevEl: slider.querySelector<HTMLElement>('.js-swiper-button-prev'),
        },
    });
    if (
        config.followsScroll === true &&
        window.matchMedia(MOTION_QUERY).matches
    ) {
        new RowShift(new SwiperRow(slider, swiper), () =>
            pageSpan(slider),
        ).start();
    }
}

document.addEventListener('DOMContentLoaded', function () {
    for (const config of SLIDERS) {
        document
            .querySelectorAll<HTMLElement>(config.selector)
            .forEach((slider) => {
                whenNearViewport(slider, () => {
                    void initSlider(slider, config).catch((error: unknown) => {
                        console.error(
                            '[Mino Slider] Initialization failed',
                            error,
                        );
                    });
                });
            });
    }
});
