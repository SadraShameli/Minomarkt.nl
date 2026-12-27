import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SplitWords } from '~/components/motion/split-title';

function boxesOf(title: string) {
    const { container } = render(<SplitWords>{title}</SplitWords>);
    const boxes = [...container.querySelectorAll('[data-letters]')];
    return {
        direction: container.firstElementChild?.getAttribute('dir'),
        words: boxes.map(({ textContent }) => textContent),
    };
}

describe('the words of a title', () => {
    it('keep their order from left to right on a page in Arabic', () => {
        expect(boxesOf('Mino Steak Special')).toEqual({
            direction: 'ltr',
            words: ['Mino', 'Steak', 'Special'],
        });
    });

    it('keep Latin words together inside an Arabic title', () => {
        expect(boxesOf('بيتزا Mino Steak مع الجبن')).toEqual({
            direction: null,
            words: ['بيتزا', 'Mino Steak', 'مع', 'الجبن'],
        });
    });
});
