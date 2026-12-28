'use client';

import { useLayoutEffect, useRef, useState } from 'react';

interface ShownText {
    readonly length: number;
    readonly text: string;
}

const WORD = /[^ \n\t]+/g;
const INGREDIENT_ENDS: ReadonlySet<string> = new Set([',', '،']);
const LOOSE_WORDS = [
    'de|een|en|het|in|met|naar|of|op|uit|van|voor',
    'a|an|and|the|on|or|from|with|for|to',
    'aus|auf|das|der|die|ein|eine|für|im|mit|oder|und|vom|von|zu',
    've|veya|ile|bir',
    'أو|على|عن|في|مع|من|إلى',
    'از|با|به|در|و|یا',
    'albo|dla|do|i|lub|na|od|oraz|w|z|ze',
    'або|в|для|до|з|зі|із|і|й|на|та|у',
].join('|');
const LOOSE_END = new RegExp(
    String.raw`(?:[\s,،;:.]|\s(?:${LOOSE_WORDS}))+$`,
    'iu',
);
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
            .findLastIndex((end) => INGREDIENT_ENDS.has(text.charAt(end - 1))) +
        1;
    return kept(ingredients >= most * LEAST_KEPT ? ingredients : most).length;
}

function measure(box: HTMLElement, text: string, width: number): number {
    const ruler = box.cloneNode(false) as HTMLElement;
    ruler.ariaHidden = 'true';
    ruler.style.position = 'absolute';
    ruler.style.visibility = 'hidden';
    ruler.style.width = `${width}px`;
    const words = document.createTextNode('');
    ruler.append(words);
    box.after(ruler);
    const length = shownLength(text, (shown) => {
        words.data = shown;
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
                setShown({ length: measure(element, text, width), text });
            }
        };
        const sizes = new ResizeObserver(([entry]) => {
            const newWidth = entry?.borderBoxSize[0]?.inlineSize ?? 0;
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
