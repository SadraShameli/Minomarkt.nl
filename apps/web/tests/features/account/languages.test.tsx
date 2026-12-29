import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { AccountPlace } from '@minomarkt/shared/values/people';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    AccountNavigation,
    AccountTabs,
} from '~/features/account/frame/account-navigation';
import { AccountSection } from '~/features/account/frame/sections';
import { PasswordColumn } from '~/features/account/password/password-column';
import { pointsSteps } from '~/features/account/points/rules';
import { OwnData } from '~/features/account/privacy/own-data';
import { SignInColumn } from '~/features/account/sign-in/sign-in-column';
import { messagesIn } from '~/lib/i18n/messages';

import { POINTS } from './points/points-settings';

const { submitSignInLink } = vi.hoisted(() => ({ submitSignInLink: vi.fn() }));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/features/account/sign-in/actions', () => ({
    submitPassword: vi.fn(),
    submitSignInLink,
}));
vi.mock('~/features/account/password/actions', () => ({
    submitNewPassword: vi.fn(),
    submitPasswordLink: vi.fn(),
}));
vi.mock('~/features/account/server/actions', () => ({
    endSession: vi.fn(),
    submitPrivacy: vi.fn(),
}));

const EMAIL = 'gast@example.test';
const DUTCH = /wachtwoord|bestelling|gegevens|inloggen|korting|verlanglijst/i;
const KEY = /(?:account|signIn|problems|common)\.[a-z]|[{}]/;

function show(locale: Locale, screenPart: ReactNode): string {
    const { container } = render(withMessages(locale, screenPart), {
        wrapper: WithQuery,
    });
    return container.textContent;
}

function expectOwnLanguage(locale: Locale, text: string): void {
    expect(text).not.toMatch(KEY);
    if (locale !== Locale.Dutch) {
        expect(text).not.toMatch(DUTCH);
    }
}

afterEach(() => {
    vi.resetAllMocks();
});

describe.each(LOCALES)('the account in %s', (locale) => {
    const { account, common, signIn } = messagesIn(locale);

    it('asks a link and says that it was sent', async () => {
        submitSignInLink.mockResolvedValue({ received: true });
        const text = show(
            locale,
            <SignInColumn returnTo={AccountPlace.Dashboard} />,
        );
        expectOwnLanguage(locale, text);
        expect(text).toContain(signIn.card.title);
        const [email] = screen.getAllByRole('textbox');
        if (email === undefined) {
            throw new Error('The form has no field');
        }
        fireEvent.change(email, { target: { value: 'nobody' } });
        fireEvent.click(screen.getByRole('button', { name: signIn.card.next }));
        await screen.findByText(common.invalidEmail);
        fireEvent.change(email, { target: { value: EMAIL } });
        fireEvent.click(screen.getByRole('button', { name: signIn.card.next }));
        expect((await screen.findByRole('status')).textContent).toContain(
            signIn.sent.back,
        );
    });

    it('asks a new password', () => {
        const text = show(
            locale,
            <PasswordColumn email={EMAIL} reason={null} undone={null} />,
        );
        expectOwnLanguage(locale, text);
        expect(text).toContain(signIn.newPassword.choose.password);
    });

    it('names every page', () => {
        const text = show(
            locale,
            <>
                <AccountNavigation
                    section={AccountSection.Details}
                    showsPoints
                />
                <AccountTabs section={AccountSection.Details} />
            </>,
        );
        expectOwnLanguage(locale, text);
        expect(text).toContain(account.frame.navigation.points);
        expect(text).toContain(account.frame.signOut);
    });

    it('explains the own data', () => {
        const text = show(locale, <OwnData customerId="cus_1" />);
        expectOwnLanguage(locale, text);
        expect(text).toContain(account.ownData.title);
    });

    it('explains the points', () => {
        const steps = pointsSteps(
            translatorIn(locale, 'account'),
            POINTS,
            locale,
        );
        expect(steps).toHaveLength(3);
        for (const { text, title } of steps) {
            expectOwnLanguage(locale, `${title} ${text}`);
        }
    });
});
