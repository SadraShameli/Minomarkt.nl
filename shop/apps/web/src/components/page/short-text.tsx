'use client';

import { useLayoutEffect, useRef, useState } from 'react';

interface ShownText {
    readonly length: number;
    readonly text: string;
}

const WORD = /[^ \n\t]+/g;
const INGREDIENT_END = ',';
const LOOSE_END =
    /(?:[\s,;:.]|\s(?:de|een|en|het|in|met|naar|of|op|uit|van|voor))+$/i;
const LEAST_KEPT = 0.6;
const DOTS = '…';

export function shownLength(
    text: string,
    fits: (shown: string) => boolean,
): number {
    if (fits(text)) {
        return text.length;
    }
    const ends = [...text.matchAll(WORD)].map(
        ({ 0: word, index }) => index + word.length,
    );
    const kept = (count: number) =>
        text.slice(0, ends[count - 1]).replace(LOOSE_END, '');
    let most = 1;
    let tooMany = ends.length;
    while (tooMany - most > 1) {
        const middle = Math.floor((most + tooMany) / 2);
        if (fits(`${kept(middle)}${DOTS}`)) {
            most = middle;
        } else {
            tooMany = middle;
        }
    }
    const ingredients =
        ends
            .slice(0, most)
            .findLastIndex((end) => text[end - 1] === INGREDIENT_END) + 1;
    return kept(ingredients >= most * LEAST_KEPT ? ingredients : most).length;
}

function measure(box: HTMLElement, text: string): number {
    const ruler = box.cloneNode(false) as HTMLElement;
    ruler.ariaHidden = 'true';
    ruler.style.position = 'absolute';
    ruler.style.visibility = 'hidden';
    ruler.style.width = `${box.getBoundingClientRect().width}px`;
    box.after(ruler);
    const length = shownLength(text, (shown) => {
        ruler.textContent = shown;
        return ruler.scrollHeight <= ruler.clientHeight + 1;
    });
    ruler.remove();
    return length;
}

export function ShortText({
    children: text,
    className,
}: {
    children: string;
    className?: string;
}) {
    const box = useRef<HTMLParagraphElement>(null);
    const [shown, setShown] = useState<ShownText | null>(null);

    useLayoutEffect(() => {
        const element = box.current;
        if (!element) {
            return undefined;
        }
        let isGone = false;
        let width = 0;
        const fit = () => {
            if (!isGone && width > 0) {
                setShown({ length: measure(element, text), text });
            }
        };
        const sizes = new ResizeObserver(() => {
            const newWidth = element.getBoundingClientRect().width;
            if (newWidth !== width) {
                width = newWidth;
                fit();
            }
        });
        sizes.observe(element);
        void document.fonts.ready.then(fit);
        return () => {
            isGone = true;
            sizes.disconnect();
        };
    }, [text]);

    const length = shown?.text === text ? shown.length : text.length;

    return (
        <p className={className} ref={box}>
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
