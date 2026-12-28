export function fadePhotos(): void {
    const FADE = { duration: 450, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' };

    const isFirstPaintOver = (): boolean =>
        performance.getEntriesByType('paint').length > 0;
    const isFromMemory = ({ currentSrc }: HTMLImageElement): boolean => {
        const loaded = performance.getEntriesByName(currentSrc).at(-1);

        return (
            loaded instanceof PerformanceResourceTiming &&
            loaded.transferSize === 0 &&
            loaded.decodedBodySize > 0
        );
    };

    document.addEventListener(
        'load',
        ({ target }) => {
            if (
                target instanceof HTMLImageElement &&
                isFirstPaintOver() &&
                !isFromMemory(target) &&
                !matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
                target.animate([{ opacity: 0 }, { opacity: 1 }], FADE);
            }
        },
        { capture: true },
    );
}
