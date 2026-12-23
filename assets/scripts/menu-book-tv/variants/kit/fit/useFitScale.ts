import type { RefObject } from 'react';

import { useLayoutEffect } from 'react';

const MIN_FIT = 0.4;
const ITERATIONS = 8;
const TITLE_FIT = '--mino-tv-kit-title-fit';
const CONTENT_FIT = '--mino-tv-kit-fit';

function titleOverflows(scope: HTMLElement): boolean {
    return Array.from(
        scope.querySelectorAll<HTMLElement>('[data-mino-tv-fit-title]'),
    ).some((title) => title.scrollWidth > title.clientWidth + 1);
}

function contentOverflows(column: HTMLElement): boolean {
    return (
        column.scrollHeight > column.clientHeight + 1 ||
        Array.from(
            column.querySelectorAll<HTMLElement>('[data-mino-tv-fit-name]'),
        ).some((name) => name.scrollWidth > name.clientWidth + 1)
    );
}

function fitEach(
    targets: readonly HTMLElement[],
    property: string,
    overflows: (target: HTMLElement) => boolean,
): void {
    const apply = (target: HTMLElement, value: number): void =>
        target.style.setProperty(property, String(value));

    for (const target of targets) {
        apply(target, 1);
    }
    const pending = targets
        .filter((target) => overflows(target))
        .map((target) => ({ high: 1, low: MIN_FIT, target }));

    for (let iteration = 0; iteration < ITERATIONS; iteration++) {
        for (const range of pending) {
            apply(range.target, (range.low + range.high) / 2);
        }
        const results = pending.map((range) => overflows(range.target));
        pending.forEach((range, index) => {
            const mid = (range.low + range.high) / 2;
            if (results[index]) {
                range.high = mid;
            } else {
                range.low = mid;
            }
        });
    }
    for (const range of pending) {
        apply(range.target, range.low);
    }
}

function fit(
    target: HTMLElement,
    property: string,
    overflows: () => boolean,
): void {
    fitEach([target], property, overflows);
}

export function useFitScale(rootRef: RefObject<HTMLElement | null>): void {
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root) {
            return;
        }

        const fitAll = (): void => {
            fit(root, TITLE_FIT, () => titleOverflows(root));

            const shared = Array.from(
                root.querySelectorAll<HTMLElement>('[data-mino-tv-fit-column]'),
            );
            fit(root, CONTENT_FIT, () => shared.some(contentOverflows));

            fitEach(
                Array.from(
                    root.querySelectorAll<HTMLElement>(
                        '[data-mino-tv-fit-own]',
                    ),
                ),
                CONTENT_FIT,
                contentOverflows,
            );
        };

        let active = true;
        let fittedSize = '';
        const sizeOf = (): string => `${root.clientWidth}x${root.clientHeight}`;
        const refit = (): void => {
            if (active && root.getClientRects().length > 0) {
                fitAll();
                fittedSize = sizeOf();
            }
        };
        const observer = new MutationObserver(refit);
        const resizeObserver = new ResizeObserver(() => {
            if (sizeOf() !== fittedSize) {
                refit();
            }
        });

        refit();
        document.fonts.addEventListener('loadingdone', refit);
        root.addEventListener('load', refit, true);
        observer.observe(root, {
            characterData: true,
            childList: true,
            subtree: true,
        });
        resizeObserver.observe(root);

        return () => {
            active = false;
            observer.disconnect();
            resizeObserver.disconnect();
            document.fonts.removeEventListener('loadingdone', refit);
            root.removeEventListener('load', refit, true);
        };
    }, [rootRef]);
}
