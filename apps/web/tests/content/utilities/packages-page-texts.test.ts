import { expect, it } from 'vitest';

import { packagesTexts } from '~/content/utilities/packages-page-texts';
import { pages } from '~/lib/i18n/messages/nl/pages';

const SHOP = { name: 'Verzonnen Winkel', town: 'Proefstad' };

it('uses the standard texts for what is empty', () => {
    const { googleText, question, text, title } = packagesTexts(
        { text: null, title: '  ' },
        pages.packages,
        SHOP,
    );
    expect(title).toBe('Pakketten en maaltijddeals');
    expect(question).toBe('Waar heb je trek in?');
    expect(text).toMatch(/haal het warm op in Proefstad\.$/);
    expect(googleText).toContain('bij Verzonnen Winkel:');
    expect(googleText).toContain('in Proefstad.');
});

it('uses what the owner wrote, with the marks filled in', () => {
    const { text, title } = packagesTexts(
        { text: 'Samen eten in [plaats]', title: ' Deals van [winkel] ' },
        pages.packages,
        SHOP,
    );
    expect(title).toBe('Deals van Verzonnen Winkel');
    expect(text).toBe('Samen eten in Proefstad');
});
