import { textsIn } from '@minomarkt/emails/texts/index';
import { messageFaults } from '@minomarkt/shared/tests/message-checks';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { expect, it } from 'vitest';

it('the texts of the mails are the same ones in every language', () => {
    expect(messageFaults(textsIn(DEFAULT_LOCALE), textsIn)).toEqual([]);
});
