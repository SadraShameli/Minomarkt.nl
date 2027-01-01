import { type RefObject, useLayoutEffect } from 'react';

import { fitEach, type FitTarget } from './fit-search';

const CONTENT_FIT = '--kit-fit';
const LETTER_FIT = '--kit-letter-fit';
const TITLE_FIT = '--kit-title-fit';
const ROUNDING = 1;

function findAll(root: HTMLElement, mark: string): HTMLElement[] {
    return [...root.querySelectorAll<HTMLElement>(`[${CSS.escape(mark)}]`)];
}

function isTooWide({ clientWidth, scrollWidth }: HTMLElement): boolean {
    return scrollWidth > clientWidth + ROUNDING;
}

function isTooFull(column: HTMLElement): boolean {
    return (
        column.scrollHeight > column.clientHeight + ROUNDING ||
        findAll(column, 'data-fit-name').some(isTooWide)
    );
}

function targetOf(
    element: HTMLElement,
    property: string,
    overflows: () => boolean,
): FitTarget {
    return {
        overflows,
        setScale: (scale) => {
            element.style.setProperty(property, String(scale));
        },
    };
}

function fitSheet(root: HTMLElement): void {
    const titles = findAll(root, 'data-fit-title');
    fitEach([targetOf(root, TITLE_FIT, () => titles.some(isTooWide))]);

    const columns = findAll(root, 'data-fit-column');
    const boxes = findAll(root, 'data-fit-own');
    for (const element of [root, ...boxes]) {
        element.style.removeProperty(LETTER_FIT);
    }
    for (const property of [CONTENT_FIT, LETTER_FIT]) {
        fitEach([targetOf(root, property, () => columns.some(isTooFull))]);
        fitEach(
            boxes.map((box) => targetOf(box, property, () => isTooFull(box))),
        );
    }
}

function photosIn(root: HTMLElement): HTMLImageElement[] {
    return [...root.querySelectorAll('img')];
}

function boxOf({ offsetHeight, offsetWidth }: HTMLElement): string {
    return `${offsetWidth}x${offsetHeight}`;
}

function photoBoxesIn(root: HTMLElement): Map<EventTarget, string> {
    return new Map(photosIn(root).map((photo) => [photo, boxOf(photo)]));
}

function isComplete(root: HTMLElement): boolean {
    return (
        document.fonts.status === 'loaded' &&
        photosIn(root).every(({ complete }) => complete)
    );
}

export function useFitScale(rootRef: RefObject<HTMLElement | null>): void {
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (root === null) {
            return;
        }
        let fittedSize = '';
        let fittedPhotos = photoBoxesIn(root);
        const sizeOf = () => `${root.clientWidth}x${root.clientHeight}`;
        const markReady = () => {
            root.toggleAttribute(
                'data-fit-ready',
                fittedSize !== '' && isComplete(root),
            );
        };
        const refit = () => {
            if (root.getClientRects().length > 0) {
                fitSheet(root);
                fittedSize = sizeOf();
                fittedPhotos = photoBoxesIn(root);
                markReady();
            }
        };
        const followPhoto = ({ target }: Event) => {
            if (
                target instanceof HTMLElement &&
                fittedPhotos.get(target) === boxOf(target)
            ) {
                markReady();
            } else {
                refit();
            }
        };
        const changes = new MutationObserver(refit);
        const resizes = new ResizeObserver(() => {
            if (sizeOf() !== fittedSize) {
                refit();
            }
        });
        const listening = new AbortController();
        const { signal } = listening;

        refit();
        document.fonts.addEventListener('loadingdone', refit, { signal });
        root.addEventListener('load', followPhoto, { capture: true, signal });
        root.addEventListener('error', refit, { capture: true, signal });
        changes.observe(root, {
            characterData: true,
            childList: true,
            subtree: true,
        });
        resizes.observe(root);

        return () => {
            changes.disconnect();
            resizes.disconnect();
            listening.abort();
        };
    }, [rootRef]);
}
