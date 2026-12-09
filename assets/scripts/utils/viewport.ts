const DEFAULT_MARGIN = '600px 0px';

export function whenNearViewport(
    element: Element,
    callback: () => void,
    margin: string = DEFAULT_MARGIN,
): void {
    if (!('IntersectionObserver' in window)) {
        callback();
        return;
    }

    const observer = new IntersectionObserver(
        (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                callback();
            }
        },
        { rootMargin: margin },
    );
    observer.observe(element);
}
