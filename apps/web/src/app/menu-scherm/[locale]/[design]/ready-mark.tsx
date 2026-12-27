'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';

import {
    type PageFault,
    PageFaultKind,
    writeFault,
} from '~/features/menu-designs/files/design-page';

const FIT_MARK = 'data-fit-ready';
const UNFITTED_SHEET = `[data-slot=sheet]:not([${FIT_MARK}])`;

interface ReadyMarkProps {
    readonly children: ReactNode;
    readonly fault: PageFault | null;
    readonly isComplete: boolean;
}

function photosIn(root: Element): HTMLImageElement[] {
    return [...root.querySelectorAll('img')];
}

function isDrawn(root: Element): boolean {
    return (
        document.fonts.status === 'loaded' &&
        photosIn(root).every(({ complete }) => complete) &&
        root.querySelector(UNFITTED_SHEET) === null
    );
}

function brokenPhotoIn(root: Element): PageFault | null {
    const broken = photosIn(root).find(
        ({ complete, naturalWidth }) => complete && naturalWidth === 0,
    );
    return broken === undefined
        ? null
        : { kind: PageFaultKind.Photo, name: broken.alt };
}

export function ReadyMark({ children, fault, isComplete }: ReadyMarkProps) {
    const root = useRef<HTMLDivElement>(null);
    const [brokenPhoto, setBrokenPhoto] = useState<PageFault | null>(null);
    const [isReady, setIsReady] = useState(false);
    const shownFault = fault ?? brokenPhoto;

    useEffect(() => {
        const element = root.current;
        if (element === null || !isComplete) {
            return;
        }
        let frame = 0;
        const look = (): void => {
            cancelAnimationFrame(frame);
            setBrokenPhoto(brokenPhotoIn(element));
            if (!isDrawn(element)) {
                setIsReady(false);
                return;
            }
            frame = requestAnimationFrame(() => {
                frame = requestAnimationFrame(() => {
                    setIsReady(isDrawn(element));
                });
            });
        };
        const changes = new MutationObserver(look);
        const listening = new AbortController();
        const { signal } = listening;

        look();
        changes.observe(element, {
            attributeFilter: [FIT_MARK],
            childList: true,
            subtree: true,
        });
        document.fonts.addEventListener('loadingdone', look, { signal });
        element.addEventListener('load', look, { capture: true, signal });
        element.addEventListener('error', look, { capture: true, signal });
        return () => {
            cancelAnimationFrame(frame);
            changes.disconnect();
            listening.abort();
        };
    }, [isComplete]);

    return (
        <div
            data-failed={
                shownFault === null ? undefined : writeFault(shownFault)
            }
            data-ready={isReady && shownFault === null ? '' : undefined}
            ref={root}
        >
            {children}
        </div>
    );
}
