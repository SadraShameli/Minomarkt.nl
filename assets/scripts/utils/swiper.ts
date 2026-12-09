type SwiperLibrary = typeof import('./swiper-library');

export class SwiperLoader {
    private static loading: Promise<SwiperLibrary> | null = null;

    public static load(): Promise<SwiperLibrary> {
        this.loading ??= import('./swiper-library').catch((error: unknown) => {
            this.loading = null;
            throw error;
        });

        return this.loading;
    }
}
