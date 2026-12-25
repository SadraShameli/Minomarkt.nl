interface HeldPlace {
    box: Element;
    duration: number;
    find: () => Element | null;
}

const OWN_MOVES = ['keydown', 'touchmove', 'wheel'] as const;
const LEAST = 1;

export function holdPlace({ box, duration, find }: HeldPlace): void {
    const place = find()?.getBoundingClientRect().top;
    if (place === undefined) {
        return;
    }

    const observer = new ResizeObserver(() => {
        const moved = (find()?.getBoundingClientRect().top ?? place) - place;
        if (Math.abs(moved) >= LEAST) {
            window.scrollBy({ behavior: 'instant', top: moved });
        }
    });
    observer.observe(box);
    const ended = new AbortController();
    const end = (): void => {
        observer.disconnect();
        ended.abort();
    };
    window.setTimeout(end, duration);
    for (const move of OWN_MOVES) {
        window.addEventListener(move, end, {
            passive: true,
            signal: ended.signal,
        });
    }
}
