import { ProblemCode } from '@minomarkt/shared/problems';
import { Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { LinkKind } from '@minomarkt/shared/values/people';
import { setCookies } from '@minomarkt/web/tests/cookies';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { LinkColumn } from '~/features/account/link/link-column';
import { textsOfLink } from '~/features/account/link/link-texts';
import { messagesIn } from '~/lib/i18n/messages';

const { showMessage, submitLink } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitLink: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageSource: { Page: 'page' },
    showMessage,
}));
vi.mock('~/features/account/link/actions', () => ({ submitLink }));

const EMAIL = 'gast@example.test';

function show(
    kind: LinkKind,
    newAccount = false,
    locale: Locale = Locale.Dutch,
): void {
    const texts = textsOfLink(translatorIn(locale, 'link'), {
        kind,
        newAccount,
        privacyKind: null,
    });
    if (texts === null) {
        throw new Error('This kind has no page');
    }
    render(
        withMessages(
            locale,
            <LinkColumn
                email={EMAIL}
                kind={kind}
                privacyLink="privacybeleid"
                texts={texts}
            />,
        ),
    );
}

afterEach(() => {
    vi.resetAllMocks();
});

it('signs in by itself, once', async () => {
    submitLink.mockReturnValue(new Promise(() => undefined));
    show(LinkKind.SignIn);
    expect(screen.getByRole('status').textContent).toContain(EMAIL);
    expect(screen.queryByRole('button')).toBeNull();
    await waitFor(() =>
        expect(submitLink).toHaveBeenCalledExactlyOnceWith(LinkKind.SignIn),
    );
});

it('gives the button back when signing in by itself fails', async () => {
    submitLink.mockRejectedValue(new Error('no connection'));
    show(LinkKind.SignIn);
    await screen.findByRole('alert');
    expect(screen.getByRole('button', { name: 'Inloggen' })).toBeDefined();
});

it.each([
    [LinkKind.SignIn, true],
    [LinkKind.EmailChange, false],
])('changes nothing before the button: %s', (kind, newAccount) => {
    show(kind, newAccount);
    expect(screen.getByRole('button')).toBeDefined();
    expect(submitLink).not.toHaveBeenCalled();
});

it('shows the privacy text for a new account', () => {
    show(LinkKind.SignIn, true);
    expect(screen.getByText('privacybeleid')).toBeDefined();
});

it('says that the address changed', async () => {
    submitLink.mockResolvedValue({ done: 'Je adres is gewijzigd.' });
    show(LinkKind.EmailChange);
    fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));
    await screen.findByText('Je adres is gewijzigd.');
    expect(submitLink).toHaveBeenCalledExactlyOnceWith(LinkKind.EmailChange);
});

it('says at once what changed in the cart', async () => {
    const text = 'De korting is vervallen.';
    submitLink.mockImplementation(async () => {
        setCookies(
            `mino_messages=${encodeURIComponent(JSON.stringify([{ kind: 'info', text }]))}`,
        );
        return { done: '1 eerdere bestelling is aan je account toegevoegd.' };
    });
    show(LinkKind.ClaimOrders);
    fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));
    await screen.findByText(/1 eerdere bestelling/);
    await waitFor(() =>
        expect(showMessage).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ stays: true, text }),
        ),
    );
});

it('opens the page again when the session ended meanwhile', async () => {
    const reload = vi
        .spyOn(window.location, 'reload')
        .mockImplementation(() => undefined);
    submitLink.mockResolvedValue({ code: ProblemCode.NotAllowed, values: {} });
    show(LinkKind.EmailChange);
    fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));
    await waitFor(() => expect(reload).toHaveBeenCalledOnce());
    expect(screen.queryByRole('alert')).toBeNull();
    reload.mockRestore();
});

it('says why an address is refused', async () => {
    submitLink.mockResolvedValue({
        code: ProblemCode.AddressInUse,
        values: {},
    });
    show(LinkKind.EmailChange);
    fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
        'hoort al bij een ander account',
    );
});

it.each(LOCALES)('is written in %s', (locale) => {
    submitLink.mockReturnValue(new Promise(() => undefined));
    show(LinkKind.SignIn, true, locale);
    const { button, text } = messagesIn(locale).link.kinds.newAccount;
    expect(screen.getByRole('button', { name: button })).toBeDefined();
    expect(document.body.textContent).toContain(text);
});
