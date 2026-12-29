import { ProblemCode } from '@minomarkt/shared/problems';
import { setCookies } from '@minomarkt/web/tests/cookies';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PasswordColumn } from '~/features/account/password/password-column';

const { showMessage, submitNewPassword, submitPasswordLink } = vi.hoisted(
    () => ({
        showMessage: vi.fn(),
        submitNewPassword: vi.fn(),
        submitPasswordLink: vi.fn(),
    }),
);

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/components/messages', () => ({
    MessageSource: { Page: 'page' },
    showMessage,
}));
vi.mock('~/features/account/password/actions', () => ({
    submitNewPassword,
    submitPasswordLink,
}));

const EMAIL = 'gast@example.test';
const DEAD = 'Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.';

function fill(label: RegExp, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function typeTwice(password: string): void {
    fill(/^Nieuw wachtwoord/, password);
    fill(/^Bevestig nieuw wachtwoord/, password);
    press('Wachtwoord opslaan');
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('asking a link', () => {
    it('says the same for every address', async () => {
        submitPasswordLink.mockResolvedValue({ received: true });
        render(<PasswordColumn email={null} reason={null} undone={null} />);
        fill(/E\u2011mailadres/, EMAIL);
        press('Stuur de link');
        await screen.findByText(/Misschien is er geen account/);
        expect(submitPasswordLink).toHaveBeenCalledExactlyOnceWith(
            { email: EMAIL },
            'token',
        );
    });

    it('asks an address of somebody who types a name', async () => {
        render(<PasswordColumn email={null} reason={null} undone={null} />);
        fill(/E\u2011mailadres/, 'samvoorbeeld');
        press('Stuur de link');
        await screen.findByText('Vul een geldig e-mailadres in.');
        expect(submitPasswordLink).not.toHaveBeenCalled();
    });

    it('has its own text after the limit of the day', async () => {
        submitPasswordLink.mockResolvedValue({
            code: ProblemCode.MailLimit,
            values: { period: 'day' },
        });
        render(<PasswordColumn email={null} reason={null} undone={null} />);
        fill(/E\u2011mailadres/, EMAIL);
        press('Stuur de link');
        await screen.findByText(/vandaag bijna geen e-mails/);
    });

    it('shows why an old link does not work', () => {
        render(<PasswordColumn email={null} reason={DEAD} undone={null} />);
        expect(screen.getByRole('alert').textContent).toBe(DEAD);
        expect(
            screen.getByRole('button', { name: 'Stuur de link' }),
        ).toBeDefined();
    });
});

describe('choosing a new password', () => {
    it('gives a password manager the right address', () => {
        const { container } = render(
            <PasswordColumn email={EMAIL} reason={null} undone={null} />,
        );
        expect(
            container
                .querySelector('[autocomplete="username"]')
                ?.getAttribute('value'),
        ).toBe(EMAIL);
        expect(
            container.querySelectorAll('[autocomplete="new-password"]'),
        ).toHaveLength(2);
    });

    it('says that it is saved', async () => {
        submitNewPassword.mockResolvedValue({ received: true });
        render(<PasswordColumn email={EMAIL} reason={null} undone={null} />);
        typeTwice('een lang wachtwoord');
        await screen.findByText('Je wachtwoord is gewijzigd.');
        expect(submitNewPassword).toHaveBeenCalledExactlyOnceWith(
            'een lang wachtwoord',
        );
    });

    it('says at once what changed in the cart', async () => {
        const text = 'De korting is vervallen.';
        submitNewPassword.mockImplementation(async () => {
            setCookies(
                `mino_messages=${encodeURIComponent(JSON.stringify([{ kind: 'info', text }]))}`,
            );
            return { received: true };
        });
        render(<PasswordColumn email={EMAIL} reason={null} undone={null} />);
        typeTwice('een lang wachtwoord');
        await screen.findByText('Je wachtwoord is gewijzigd.');
        expect(showMessage).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ stays: true, text }),
        );
    });

    it('goes back to asking when the link died meanwhile', async () => {
        submitNewPassword.mockResolvedValue({
            code: ProblemCode.LinkUsed,
            values: {},
        });
        render(<PasswordColumn email={EMAIL} reason={null} undone={null} />);
        typeTwice('een lang wachtwoord');
        await screen.findByText(DEAD);
        expect(
            screen.getByRole('button', { name: 'Stuur de link' }),
        ).toBeDefined();
    });
});
