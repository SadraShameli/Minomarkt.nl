import { numberText } from '@minomarkt/shared/format';
import { useLocale } from 'next-intl';

import { unbroken } from '~/lib/unbroken';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

import { type Figure, figuresOf } from './figures-of';

function FigureLine({ number, prefix, suffix, text }: Figure) {
    const locale = useLocale();
    const after = [suffix, text].filter(Boolean).join(' ');

    return (
        <span>
            {prefix && `${prefix} `}
            {numberText(number, { useGrouping: false }, locale)}
            {after && ` ${unbroken(after)}`}
        </span>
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
