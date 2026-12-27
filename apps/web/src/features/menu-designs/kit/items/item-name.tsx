import type { MenuItem } from '~/features/menu-designs/menu/menu-item';
import { word } from '~/features/menu-designs/words';

import { LABEL_WORDS, LabelIcon } from './label-icon';

const FIXED_SPACE = '\u00A0';

export function ItemName({ item }: { readonly item: MenuItem }) {
    if (item.labels.length === 0) {
        return item.title;
    }

    return (
        <>
            {item.title}
            <span className="whitespace-nowrap">
                {FIXED_SPACE}
                {item.labels.map((label) => (
                    <span
                        aria-label={word(LABEL_WORDS[label])}
                        className="ml-[0.36em] inline-flex size-[0.86em] align-[-0.07em] first:ml-[0.1em]"
                        key={label}
                        role="img"
                    >
                        <LabelIcon className="size-full" label={label} />
                    </span>
                ))}
            </span>
        </>
    );
}
