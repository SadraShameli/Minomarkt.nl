import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { LOCALES } from '@minomarkt/shared/values/locale';
import { SOURCE_FOLDER } from '@minomarkt/web/tests/folders';
import { render, screen } from '@testing-library/react';
import { useTranslations } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { ChosenWords } from '~/components/chosen-words';
import { ORDER_WORDS, OWN_ORDER_WORDS } from '~/features/order/browser-words';
import { messagesIn } from '~/lib/i18n/messages';

vi.mock('next-intl/server', () => ({
    getMessages: () => Promise.resolve(messagesIn('nl')),
}));

function Back() {
    return useTranslations('account.addresses')('back');
}

it('gives the browser the words it needs, and no others', async () => {
    const page = await ChosenWords({
        account: ['addresses'],
        children: <Back />,
    });
    render(page);
    expect(screen.getByText('Terug naar adressen')).toBeTruthy();
    const words: unknown = expect.any(Object);
    expect(page.props).toHaveProperty('messages.account', {
        addresses: words,
    });
});

describe('the words of an order in the browser', () => {
    const sent = [...ORDER_WORDS, ...OWN_ORDER_WORDS];
    const PART = /useTranslations\('order\.(\w+)/g;
    const files = globSync('features/{order,receipt}/*.tsx', {
        cwd: SOURCE_FOLDER,
    }).filter((file) => !/pay|order-hidden/.test(file));

    it('hold every part that a file of the order names', () => {
        const named = files.flatMap((file) =>
            [
                ...readFileSync(
                    path.join(SOURCE_FOLDER, file),
                    'utf8',
                ).matchAll(PART),
            ].map(([, part]) => part),
        );
        expect(named.length).toBeGreaterThan(4);
        for (const part of named) {
            expect(sent).toContain(part);
        }
    });

    it.each(LOCALES)('are there in %s', (locale) => {
        const { order } = messagesIn(locale);
        expect(sent.every((part) => part in order)).toBe(true);
    });
});
