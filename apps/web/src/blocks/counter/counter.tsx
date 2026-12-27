import { CountUp } from '~/components/motion/count-up';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { unbroken } from '~/lib/unbroken';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

import { type Figure, figuresOf, numberText } from './figures-of';

function FigureLine({ number, prefix, suffix, text }: Figure) {
    const after = [suffix, text].filter(Boolean).join(' ');

    return (
        <Enter effect={EntranceEffect.Rise} render={<span />}>
            {prefix && `${prefix} `}
            <CountUp>{numberText(number)}</CountUp>
            {after && ` ${unbroken(after)}`}
        </Enter>
    );
}

export function Counter({ block }: BlockProps) {
    return (
        <Section
            lines={figuresOf(block).map((figure) => (
                <FigureLine key={figure.id} {...figure} />
            ))}
        />
    );
}
