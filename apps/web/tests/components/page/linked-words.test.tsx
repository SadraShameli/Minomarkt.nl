import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { LinkedWords } from '~/components/page/linked-words';
import { withoutLinks } from '~/lib/link-in-text';

vi.mock('next/navigation', () => ({ usePathname: () => '/menu/' }));

const TEXT =
    'Erbij een <a href="/product-category/salades/">salade</a> of <a href="/product-category/drinken/">drinken</a>?';

describe('a link in a text of the shop', () => {
    it('can be pressed, and the words around it stay', () => {
        const { container } = render(
            withMessages('nl', <LinkedWords>{TEXT}</LinkedWords>),
        );
        expect(container.textContent).toBe('Erbij een salade of drinken?');
        expect(
            screen.getAllByRole('link').map((link) => link.textContent),
        ).toEqual(['salade', 'drinken']);
        expect(
            screen.getByRole('link', { name: 'salade' }).getAttribute('href'),
        ).toBe('/product-category/salades/');
    });

    it('is only its words where no link can stand', () => {
        expect(withoutLinks(TEXT)).toBe('Erbij een salade of drinken?');
        expect(withoutLinks('Gewoon tekst')).toBe('Gewoon tekst');
    });
});
