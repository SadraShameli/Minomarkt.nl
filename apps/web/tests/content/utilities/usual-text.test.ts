import { LOCALES } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import { usualText } from '~/content/utilities/usual-text';
import { messagesIn } from '~/lib/i18n/messages';

const cartTitle = usualText(({ frame }) => frame.cart);

describe('the start value of a field', () => {
    it.each(LOCALES)('stands in %s when that language is filled', (locale) => {
        expect(cartTitle({ locale })).toBe(messagesIn(locale).frame.cart);
    });

    it('is Dutch without a language', () => {
        expect(cartTitle({})).toBe('Winkelmandje');
    });
});
