const OWN_MOVES = ['keydown', 'touchmove', 'wheel'] as const;
const LEAST = 1;

function scrollerOf(element: Element): Element | Window {
    for (
        let parent = element.parentElement;
        parent !== null && parent !== document.body;
        parent = parent.parentElement
    ) {
        const { overflowY } = getComputedStyle(parent);
        if (overflowY === 'auto' || overflowY === 'scroll') {
            return parent;
        }
    }
    return window;
}

export function holdPlace(
    element: Element,
    { duration, within }: { duration: number; within: Element },
): void {
    const scroller = scrollerOf(element);
    const place = element.getBoundingClientRect().top;
    const observer = new ResizeObserver(() => {
        const moved = element.getBoundingClientRect().top - place;
        if (Math.abs(moved) >= LEAST) {
            scroller.scrollBy({ behavior: 'instant', top: moved });
        }
    });
    observer.observe(within);
    const ended = new AbortController();
    const end = () => {
        window.clearTimeout(timer);
        observer.disconnect();
        ended.abort();
    };
    const timer = window.setTimeout(end, duration);
    for (const move of OWN_MOVES) {
        window.addEventListener(move, end, {
            passive: true,
            signal: ended.signal,
        });
    }
}
