import type Swiper from 'swiper';

import { SwiperLoader } from '~/scripts/utils';

const onChangeNavigation = (
    swiperMain: Swiper,
    navNext: HTMLElement,
    navPrevious: HTMLElement,
): void => {
    if (swiperMain.activeIndex === 0) {
        navPrevious.classList.add('is-disabled');
    } else {
        navPrevious.classList.remove('is-disabled');
    }

    if (swiperMain.activeIndex === swiperMain.slides.length - 1) {
        navNext.classList.add('is-disabled');
    } else {
        navNext.classList.remove('is-disabled');
    }
};

const sliderNavigation = (
    swiperMain: Swiper,
    sliderMain: HTMLElement,
): void => {
    const navNext = sliderMain.querySelector<HTMLElement>(
        '.js-swiper-button-next',
    );
    const navPrevious = sliderMain.querySelector<HTMLElement>(
        '.js-swiper-button-prev',
    );
    if (!navNext || !navPrevious) {
        return;
    }

    navPrevious.classList.add('is-disabled');

    navNext.addEventListener('click', () => {
        swiperMain.slideNext();
        onChangeNavigation(swiperMain, navNext, navPrevious);
    });

    navPrevious.addEventListener('click', () => {
        swiperMain.slidePrev();
        onChangeNavigation(swiperMain, navNext, navPrevious);
    });
};

const initProductDetailSlider = async (): Promise<void> => {
    const sliderMain = document.querySelector<HTMLElement>(
        '.js-product-detail-slider-main',
    );
    const sliderThumbs = document.querySelector<HTMLElement>(
        '.js-product-detail-slider-thumbs',
    );
    if (!sliderMain) {
        return;
    }

    const { Swiper, Thumbs } = await SwiperLoader.load();

    if (!sliderThumbs) {
        new Swiper(sliderMain, {
            spaceBetween: 0,
        });
        return;
    }

    const swiperThumbs = new Swiper(sliderThumbs, {
        spaceBetween: 0,
        slidesPerView: 'auto',
        freeMode: true,
        watchSlidesProgress: true,
    });

    const swiperMain = new Swiper(sliderMain, {
        modules: [Thumbs],
        spaceBetween: 0,
        thumbs: {
            swiper: swiperThumbs,
        },
    });

    const navNext = sliderMain.querySelector<HTMLElement>(
        '.js-swiper-button-next',
    );
    const navPrevious = sliderMain.querySelector<HTMLElement>(
        '.js-swiper-button-prev',
    );

    if (navNext && navPrevious) {
        sliderNavigation(swiperMain, sliderMain);
        onChangeNavigation(swiperMain, navNext, navPrevious);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    void initProductDetailSlider().catch((error: unknown) => {
        console.error('[Mino Product Gallery] Initialization failed', error);
    });
});
