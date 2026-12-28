export const HEADER = 'header:not(main header)';

export const ZOOMED_IN = 1.01;

const AT_REST_MS = 150;

type Move =
    | 'animationend'
    | 'click'
    | 'focusin'
    | 'focusout'
    | 'resize'
    | 'scroll'
    | 'touchmove'
    | 'transitionend';

interface Following {
    readonly hear: () => void;
    readonly hearsInside?: boolean;
    readonly moves: readonly Move[];
    readonly seesKeyboard?: boolean;
    readonly seesLength?: boolean;
}

interface Turn {
    readonly cancel: () => void;
    readonly plan: () => void;
}

export type Edges = Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>;

export function followPage({
    hear,
    hearsInside = true,
    moves,
    seesKeyboard = false,
    seesLength = false,
}: Following): () => void {
    const ended = new AbortController();
    const options = {
        capture: hearsInside,
        passive: true,
        signal: ended.signal,
    };
    for (const move of moves) {
        window.addEventListener(move, () => hear(), options);
    }
    if (seesKeyboard) {
        window.visualViewport?.addEventListener(
            'resize',
            () => hear(),
            options,
        );
    }
    const length = new ResizeObserver(() => hear());
    if (seesLength) {
        length.observe(document.body);
    }

    return () => {
        ended.abort();
        length.disconnect();
    };
}

export function onNextFrame(run: () => void): Turn {
    let frame = 0;

    return {
        cancel: () => window.cancelAnimationFrame(frame),
        plan: () => {
            frame ||= window.requestAnimationFrame(() => {
                frame = 0;
                run();
            });
        },
    };
}

export function whenAtRest(run: () => void): Turn {
    let clock = 0;

    return {
        cancel: () => window.clearTimeout(clock),
        plan: () => {
            window.clearTimeout(clock);
            clock = window.setTimeout(run, AT_REST_MS);
        },
    };
}

export function sharesColumn(
    one: Pick<Edges, 'left' | 'right'>,
    other: Pick<Edges, 'left' | 'right'>,
    gap = 0,
): boolean {
    return one.left < other.right + gap && one.right > other.left - gap;
}

export function overlaps(one: Edges, other: Edges, gap = 0): boolean {
    return (
        sharesColumn(one, other, gap) &&
        one.top < other.bottom + gap &&
        one.bottom > other.top - gap
    );
}

export function partsOf(
    selector: string,
    isAsked: (part: HTMLElement, box: DOMRect) => boolean,
    root: ParentNode = document,
): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(selector)].filter((part) =>
        isAsked(part, part.getBoundingClientRect()),
    );
}

export function followKeyboard(hear: () => void): () => void {
    const view = window.visualViewport;
    hear();
    view?.addEventListener('resize', hear);
    view?.addEventListener('scroll', hear);
    return () => {
        view?.removeEventListener('resize', hear);
        view?.removeEventListener('scroll', hear);
    };
}

export function keyboardHeight(): number {
    const view = window.visualViewport;
    const { height, width } = window.screen;
    const isLaidOut = window.innerWidth <= Math.max(height, width);

    return view && isLaidOut && view.scale <= ZOOMED_IN
        ? Math.max(0, window.innerHeight - view.height - view.offsetTop)
        : 0;
}
