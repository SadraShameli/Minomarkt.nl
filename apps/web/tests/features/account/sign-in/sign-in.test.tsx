import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { AccountPlace } from '@minomarkt/shared/values/people';
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { wholeEmailWord } from '~/components/page/title-measure';
import { SignInColumn } from '~/features/account/sign-in/sign-in-column';

const { submitPassword, submitSignInLink } = vi.hoisted(() => ({
    submitPassword: vi.fn(),
    submitSignInLink: vi.fn(),
}));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/features/account/sign-in/actions', () => ({
    submitPassword,
    submitSignInLink,
}));

const EMAIL = 'gast@example.test';
const assign = vi.fn();

function show(notice?: string): void {
    render(
        <SignInColumn
            address="/account/bestellingen/"
            notice={notice}
            returnTo={AccountPlace.Dashboard}
        />,
    );
}

function fill(label: RegExp, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function openPassword(): void {
    press('Liever inloggen met een wachtwoord?');
}

beforeEach(() => {
    vi.stubGlobal('location', { assign });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('asking a link', () => {
    it.each([
        ['', 'E-mailadres is een verplicht veld.'],
        ['geen adres', 'Vul een geldig e-mailadres in.'],
        [
            `${'a'.repeat(100)}@example.test`,
            'Dit e-mailadres is te lang. Gebruik een adres van maximaal 100 tekens.',
        ],
    ])('refuses the address "%s"', async (address, text) => {
        show();
        fill(/E\u2011mailadres/, address);
        press('Ga verder');
        await screen.findByText(text);
        expect(submitSignInLink).not.toHaveBeenCalled();
    });

    it('shows where to look and can go back', async () => {
        submitSignInLink.mockResolvedValue({ received: true });
        show();
        fill(/E\u2011mailadres/, ` ${EMAIL} `);
        press('Ga verder');
        await screen.findByRole('heading', { name: /Kijk in je e\u2011mail/ });
        expect(submitSignInLink).toHaveBeenCalledExactlyOnceWith(
            { email: EMAIL, returnTo: AccountPlace.Dashboard },
            'token',
        );
        press('Terug naar inloggen');
        expect(
            screen.getByRole('heading', { name: 'Mijn account' }),
        ).toBeDefined();
    });

    it('opens the password part after the limit of the day', async () => {
        submitSignInLink.mockResolvedValue({
            code: ProblemCode.MailLimit,
            values: { period: 'day' },
        });
        show();
        fill(/E\u2011mailadres/, EMAIL);
        press('Ga verder');
        await screen.findByText(/vandaag geen inloglink mailen/);
        expect(screen.getByRole('button', { name: 'Inloggen' })).toBeDefined();
        expect(screen.getByDisplayValue(EMAIL)).toBeDefined();
    });
});

describe('signing in with a password', () => {
    it('goes to the page that was asked', async () => {
        submitPassword.mockResolvedValue({ received: true });
        show();
        fill(/E\u2011mailadres/, EMAIL);
        openPassword();
        fill(/^Wachtwoord/, 'een lang wachtwoord');
        press('Inloggen');
        await waitFor(() =>
            expect(assign).toHaveBeenCalledWith('/account/bestellingen/'),
        );
        expect(submitPassword).toHaveBeenCalledExactlyOnceWith(
            {
                email: EMAIL,
                password: 'een lang wachtwoord',
                staySignedIn: false,
            },
            'token',
        );
    });

    it('keeps what was typed after a refusal', async () => {
        submitPassword.mockResolvedValue({
            code: ProblemCode.SignInFailed,
            values: {},
        });
        show();
        fill(/E\u2011mailadres/, EMAIL);
        openPassword();
        fill(/^Wachtwoord/, 'fout');
        press('Inloggen');
        await screen.findByText(
            'Dit e-mailadres of wachtwoord klopt niet. Je kunt ook inloggen met een link per e-mail of met Google.',
        );
        expect(screen.getByDisplayValue(EMAIL)).toBeDefined();
        expect(screen.getByDisplayValue('fout')).toBeDefined();
        expect(assign).not.toHaveBeenCalled();
    });

    it('speaks of too many tries', async () => {
        submitPassword.mockResolvedValue({
            code: ProblemCode.TooManyAttempts,
            values: { limit: LimitName.LoginUser, waitSeconds: 60 },
        });
        show();
        fill(/E\u2011mailadres/, EMAIL);
        openPassword();
        fill(/^Wachtwoord/, 'fout');
        press('Inloggen');
        await screen.findByText(/Te veel inlogpogingen/);
    });

    it('opens by itself when a password is filled in', () => {
        show();
        expect(screen.queryByRole('button', { name: 'Inloggen' })).toBeNull();
        fill(/^Wachtwoord/, 'uit de kluis');
        expect(screen.getByRole('button', { name: 'Inloggen' })).toBeDefined();
    });

    it('opens by itself when the browser filled it in earlier', async () => {
        const part = <SignInColumn returnTo={AccountPlace.Dashboard} />;
        const container = document.createElement('div');
        document.body.append(container);
        container.innerHTML = renderToString(part);
        const field = within(container).getByLabelText(/^Wachtwoord/);
        assert(field instanceof HTMLInputElement);
        field.value = 'uit de kluis';
        render(part, { container, hydrate: true });
        expect(
            await screen.findByRole('button', { name: 'Inloggen' }),
        ).toBeDefined();
        press(wholeEmailWord('Liever een link per e-mail?'));
        expect(screen.queryByRole('button', { name: 'Inloggen' })).toBeNull();
    });

    it('moves to the field that is still empty', async () => {
        show();
        openPassword();
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByLabelText(/E\u2011mailadres/),
            ),
        );
        press(wholeEmailWord('Liever een link per e-mail?'));
        fill(/E\u2011mailadres/, EMAIL);
        openPassword();
        await waitFor(() =>
            expect(document.activeElement).toBe(
                screen.getByLabelText(/^Wachtwoord/),
            ),
        );
    });

    it('shows and hides the password', () => {
        show();
        openPassword();
        const field = screen.getByLabelText(/^Wachtwoord/);
        press('Toon wachtwoord');
        expect(field.getAttribute('type')).toBe('text');
        press('Verberg wachtwoord');
        expect(field.getAttribute('type')).toBe('password');
    });
});

it('says why somebody has to sign in', () => {
    show('Je was intussen uitgelogd.');
    expect(screen.getByText('Je was intussen uitgelogd.')).toBeDefined();
});

it('shows the title and text of the page', () => {
    render(
        <SignInColumn
            heading="Welkom terug"
            intro="Fijn dat je er weer bent."
            returnTo={AccountPlace.Dashboard}
        />,
    );
    expect(screen.getByRole('heading', { name: 'Welkom terug' })).toBeDefined();
    expect(screen.getByText('Fijn dat je er weer bent.')).toBeDefined();
});
