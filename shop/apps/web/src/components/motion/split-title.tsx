import {
    Children,
    type CSSProperties,
    Fragment,
    type ReactNode,
} from 'react';

import { EntranceEffect } from './effects';
import { Enter, type EnterProps } from './enter';

const FIRST_WORD_STEP = 55;
const SPACES = /[ \n\t]+/;

type LetterStyle = CSSProperties & Record<`--${string}`, string>;

function lettersStyle(place: number): LetterStyle {
    return { '--word-wait': `${place * FIRST_WORD_STEP}ms` };
}

function wordsOf(children: ReactNode): ReactNode[] {
    return Children.toArray(children).flatMap((child) =>
        typeof child === 'string' ? child.split(SPACES).filter(Boolean) : child,
    );
}

export function SplitWords({ children }: { readonly children: ReactNode }) {
    return wordsOf(children).map((word, place) => (
        <Fragment key={place}>
            {place > 0 && ' '}
            <span className="-mx-[0.06em] -mt-[0.14em] -mb-[0.22em] inline-block overflow-clip px-[0.06em] pt-[0.14em] pb-[0.22em] align-top">
                <span
                    className="in-entering:animate-enter-word inline-block"
                    data-letters=""
                    style={lettersStyle(place)}
                >
                    {word}
                </span>
            </span>
        </Fragment>
    ));
}

export interface SplitTitleProps extends Omit<EnterProps, 'effect'> {
    readonly effect?:
        | typeof EntranceEffect.Heading
        | typeof EntranceEffect.Title;
}

export function SplitTitle({
    children,
    effect = EntranceEffect.Title,
    render = <h2 />,
    ...props
}: SplitTitleProps) {
    return (
        <Enter effect={effect} render={render} {...props}>
            <SplitWords>{children}</SplitWords>
        </Enter>
    );
}
