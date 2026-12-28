import { Children, Fragment, type ReactNode } from 'react';

import { EntranceEffect } from './effects';
import { Enter, type EnterProps } from './enter';
import type { MotionStyle } from './timing';

const FIRST_WORD_STEP = 55;
const SPACES = /[ \n\t]+/;
const RIGHT_TO_LEFT = /\p{Script=Arabic}/u;

function lettersStyle(place: number): MotionStyle {
    return { '--word-wait': `${place * FIRST_WORD_STEP}ms` };
}

function wordsIn(text: string): string[] {
    const words = text.split(SPACES).filter(Boolean);
    if (!RIGHT_TO_LEFT.test(text)) {
        return words;
    }
    return words.reduce<string[]>((joined, word) => {
        const before = joined.at(-1);
        return before === undefined ||
            RIGHT_TO_LEFT.test(before) ||
            RIGHT_TO_LEFT.test(word)
            ? [...joined, word]
            : [...joined.slice(0, -1), `${before} ${word}`];
    }, []);
}

function wordsOf(parts: readonly ReactNode[]): ReactNode[] {
    return parts.flatMap((part) =>
        typeof part === 'string' ? wordsIn(part) : [part],
    );
}

function isLeftToRight(parts: readonly ReactNode[]): boolean {
    return (
        parts.length > 0 &&
        parts.every(
            (part) => typeof part === 'string' && !RIGHT_TO_LEFT.test(part),
        )
    );
}

export function SplitWords({ children }: { readonly children: ReactNode }) {
    const parts = Children.toArray(children);

    return (
        <span dir={isLeftToRight(parts) ? 'ltr' : undefined}>
            {wordsOf(parts).map((word, place) => (
                <Fragment key={place}>
                    {place > 0 && ' '}
                    <span className="-mx-[0.06em] -mt-[0.14em] -mb-[0.22em] inline-block overflow-clip px-[0.06em] pt-[0.14em] pb-[0.22em] align-top rtl:-mt-[0.26em] rtl:-mb-[0.32em] rtl:pt-[0.26em] rtl:pb-[0.32em]">
                        <span
                            className="inline-block in-entering:animate-enter-word"
                            data-letters=""
                            style={lettersStyle(place)}
                        >
                            {word}
                        </span>
                    </span>
                </Fragment>
            ))}
        </span>
    );
}

export function SplitTitle({
    children,
    render = <h2 />,
    ...props
}: Omit<EnterProps, 'effect'>) {
    return (
        <Enter effect={EntranceEffect.Title} render={render} {...props}>
            <SplitWords>{children}</SplitWords>
        </Enter>
    );
}
