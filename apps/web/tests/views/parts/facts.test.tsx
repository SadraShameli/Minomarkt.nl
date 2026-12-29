import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings/names';
import { LinkKind } from '~/content/fields/link';
import { FactValues } from '~/views/parts/fact-values';
import { Facts } from '~/views/parts/facts';

const WORD = {
    description: null,
    drawing: DrawingName.Butcher,
    id: '1',
    label: 'Halal slager',
};
const LINK = {
    address: '/halal-slager/',
    id: '7',
    kind: LinkKind.Page,
    look: null,
    newTab: false,
    text: '',
};

function show(...facts: readonly object[]): void {
    render(withMessages('nl', <Facts facts={FactValues.parse(facts)} />));
}

it('is a link only when the owner chose a page', () => {
    show(
        { ...WORD, link: LINK },
        { ...WORD, id: '2', label: 'Pakketpunt', link: null },
        { ...WORD, id: '3', label: 'Grill' },
    );
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('/halal-slager/');
    expect(links[0]?.textContent).toBe('Halal slager');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
});

it('reads out the explanation in place of the word', () => {
    show({ ...WORD, description: 'Vers halal vlees', link: LINK });
    expect(
        screen.getByRole('link', { name: 'Vers halal vlees' }),
    ).toBeDefined();
});
