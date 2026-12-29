export function fadePhotos(signal?: AbortSignal): void {
    const FADE = { duration: 450, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' };
    const APPEAR = { opacity: [0, 1] };
    const SHARPEN = {
        composite: 'add',
        filter: ['blur(24px)', 'blur(0)'],
    } as const;
    const shown = new WeakSet<HTMLImageElement>();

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
            if (!(target instanceof HTMLImageElement) || shown.has(target)) {
                return;
            }
            shown.add(target);
            if (
                isFirstPaintOver() &&
                !isFromMemory(target) &&
                !matchMedia('(prefers-reduced-motion: reduce)').matches
            ) {
                const hasPreview = target.style.backgroundImage !== '';
                target.animate(hasPreview ? SHARPEN : APPEAR, FADE);
            }
        },
        { capture: true, ...(signal && { signal }) },
    );
}
