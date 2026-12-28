import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render } from '@testing-library/react';
import { NextIntlClientProvider, useLocale, useTranslations } from 'next-intl';
import { expect, it } from 'vitest';

import { MoreMessages } from '~/components/more-messages';
import { pickParts } from '~/lib/i18n/message-parts';
import { messagesIn } from '~/lib/i18n/messages';

function Words() {
    const frame = useTranslations('frame');
    const link = useTranslations('link');
    return `${useLocale()} | ${frame('search')} | ${link('toAccount')}`;
}

it('adds a part to the texts that are there, in the same language', () => {
    const messages = messagesIn('tr');
    render(
        withMessages(
            'nl',
            <NextIntlClientProvider
                locale="tr"
                messages={pickParts(messages, ['frame'])}
                timeZone="Europe/Amsterdam"
            >
                <MoreMessages messages={pickParts(messages, ['link'])}>
                    <Words />
                </MoreMessages>
            </NextIntlClientProvider>,
        ),
    );
    expect(document.body.textContent).toBe(
        `tr | ${messages.frame.search} | ${messages.link.toAccount}`,
    );
});
