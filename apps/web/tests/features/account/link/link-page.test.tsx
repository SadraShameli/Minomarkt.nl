import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { AccountPlace, LinkKind } from '@minomarkt/shared/values/people';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { AccountMoment } from '~/components/problem-text/account';
import { LinkPage } from '~/features/account/link/link-page';
import { messagesIn } from '~/lib/i18n/messages';
import type { MessageNamespace } from '~/lib/i18n/translator';

const EMAIL = 'nieuw@example.test';

const mocks = vi.hoisted(() => ({
    getTranslations: vi.fn(),
    lookAtLink: vi.fn(),
    showSignIn: vi.fn(),
}));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve('nl'),
    getTranslations: mocks.getTranslations,
}));
vi.mock('~/components/part-messages', () => ({ PartMessages: () => null }));
vi.mock('~/features/account/link/link-column', () => ({
    LinkColumn: () => null,
}));
vi.mock('~/features/account/link/link-cookie', () => ({
    readLinkCode: () => Promise.resolve('invented-code'),
}));
vi.mock('~/features/account/server/own', () => ({ readOwnAccount: vi.fn() }));
vi.mock('~/features/account/sign-in/auth-frame', () => ({
    AuthFrame: () => <p>bevestigen</p>,
}));
vi.mock('~/features/account/sign-in/sign-in-page', () => ({
    SignInPage: (props: object) => {
        mocks.showSignIn(props);
        return <p>inloggen</p>;
    },
}));
vi.mock('~/lib/i18n/navigation', () => ({ Link: vi.fn(), redirect: vi.fn() }));
vi.mock('~/server/content/page-links', () => ({ readPageLinks: vi.fn() }));
vi.mock('~/server/shop', () => ({
    lookAtLink: mocks.lookAtLink,
    readSettings: () => Promise.resolve({ points: { enabled: false } }),
}));

async function show(needsSignIn: boolean, locale: Locale): Promise<void> {
    mocks.getTranslations.mockImplementation((namespace: MessageNamespace) =>
        Promise.resolve(translatorIn(locale, namespace)),
    );
    mocks.lookAtLink.mockResolvedValue({
        email: EMAIL,
        kind: LinkKind.EmailChange,
        needsSignIn,
        newAccount: false,
        privacyKind: null,
    });
    render(await LinkPage({ moment: AccountMoment.EmailChange }));
}

beforeEach(() => {
    vi.resetAllMocks();
});

it.each(LOCALES)(
    'asks to sign in first and says why, in %s',
    async (locale) => {
        await show(true, locale);
        const { text, title } = messagesIn(locale).link.signInFirst;
        expect(mocks.showSignIn).toHaveBeenCalledWith({
            address: '/account/link/?soort=adres',
            heading: title,
            notice: text,
            returnTo: AccountPlace.Details,
        });
        expect(text).not.toContain(EMAIL);
    },
);

it('shows the button in the browser of the account', async () => {
    await show(false, Locale.Dutch);
    expect(screen.getByText('bevestigen')).toBeDefined();
    expect(mocks.showSignIn).not.toHaveBeenCalled();
});
