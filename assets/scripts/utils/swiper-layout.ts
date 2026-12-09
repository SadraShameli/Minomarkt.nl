import type Swiper from 'swiper';

export class SwiperLayout {
    private static readonly GAP_PROPERTY = '--mino-slider-gap';

    public static initialize(swiper: Swiper): void {
        SwiperLayout.synchronize(swiper);
        if (swiper.el.scrollLeft === 0) {
            return;
        }
        const viewport = swiper.el.getBoundingClientRect();
        let nearest = Number.POSITIVE_INFINITY;
        Array.from(swiper.slidesEl.children).forEach((slide, index) => {
            const bounds = slide.getBoundingClientRect();
            const distance = Math.abs(
                swiper.rtl
                    ? bounds.right - viewport.right
                    : bounds.left - viewport.left,
            );
            if (distance < nearest) {
                nearest = distance;
                swiper.params.initialSlide = index;
            }
        });
        swiper.el.scrollLeft = 0;
    }

    public static synchronize(swiper: Swiper): void {
        const gap = Number.parseFloat(
            getComputedStyle(swiper.el).getPropertyValue(
                SwiperLayout.GAP_PROPERTY,
            ),
        );
        if (!Number.isFinite(gap) || gap < 0) {
            throw new RangeError('Slider spacing must be a nonnegative length');
        }
        swiper.params.spaceBetween = gap;
    }
}
