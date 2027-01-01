'use client';

import { useLayoutEffect, useRef, useState } from 'react';

import { DOTS, type Measured, shownLengths } from './shown-lengths';

interface ShownText {
    readonly length: number;
    readonly text: string;
}

interface Box {
    readonly show: (shown: ShownText) => void;
    readonly text: string;
    readonly width: number;
}

const boxes = new Map<Element, Box>();
let isWaitingForLetters = false;

function rulerOf(element: Element, width: number): HTMLElement {
    const ruler = element.cloneNode(false) as HTMLElement;
    ruler.ariaHidden = 'true';
    ruler.style.position = 'absolute';
    ruler.style.visibility = 'hidden';
    ruler.style.width = `${width}px`;
    return ruler;
}

function measuredBy(ruler: HTMLElement, text: string): Measured {
    return {
        fits: () => ruler.scrollHeight <= ruler.clientHeight + 1,
        text,
        write: (shown) => {
            ruler.textContent = shown;
        },
    };
}

function fit(elements: Iterable<Element>): void {
    const fitted = [...elements].flatMap((element) => {
        const box = boxes.get(element);
        return box && box.width > 0
            ? [{ box, element, ruler: rulerOf(element, box.width) }]
            : [];
    });
    for (const { element, ruler } of fitted) {
        element.after(ruler);
    }
    const lengths = shownLengths(
        fitted.map(({ box, ruler }) => measuredBy(ruler, box.text)),
    );
    for (const [place, { box, ruler }] of fitted.entries()) {
        const { show, text } = box;
        ruler.remove();
        show({ length: lengths[place] ?? text.length, text });
    }
}

async function fitWithLetters(): Promise<void> {
    if (isWaitingForLetters || document.fonts.status === 'loaded') {
        return;
    }
    isWaitingForLetters = true;
    await document.fonts.ready;
    isWaitingForLetters = false;
    fit(boxes.keys());
}

function followSizes(entries: readonly ResizeObserverEntry[]): void {
    const changed = entries.filter(({ borderBoxSize: [size], target }) => {
        const box = boxes.get(target);
        const width = size?.inlineSize ?? 0;
        if (box === undefined || box.width === width) {
            return false;
        }
        boxes.set(target, { ...box, width });
        return true;
    });
    fit(changed.map(({ target }) => target));
    void fitWithLetters();
}

let sizes: ResizeObserver | undefined;

export function ShortText({
    children: text,
    className,
}: {
    children: string;
    className?: string;
}) {
    const paragraph = useRef<HTMLParagraphElement>(null);
    const [shown, setShown] = useState<ShownText | null>(null);

    useLayoutEffect(() => {
        const element = paragraph.current;
        if (!element) {
            return undefined;
        }
        sizes ??= new ResizeObserver(followSizes);
        const followed = sizes;
        boxes.set(element, { show: setShown, text, width: 0 });
        followed.observe(element);
        return () => {
            boxes.delete(element);
            followed.unobserve(element);
        };
    }, [text]);

    const length = shown?.text === text ? shown.length : text.length;

    return (
        <p className={className} ref={paragraph}>
            {text.slice(0, length)}
            {length < text.length && (
                <>
                    <span aria-hidden>{DOTS}</span>
                    <span className="sr-only">{text.slice(length)}</span>
                </>
            )}
        </p>
    );
}
