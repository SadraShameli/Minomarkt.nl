import { MailLimitPeriod, ProblemCode } from '@minomarkt/shared/problems';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OwnData } from '~/features/account/privacy/own-data';

const { showMessage, submitPrivacy } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitPrivacy: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage,
}));
vi.mock('~/features/account/privacy/actions', () => ({ submitPrivacy }));

function press(name: string): void {
    const button = screen.getAllByRole('button', { name }).at(-1);
    if (!button) {
        throw new Error(`There is no button ${name}.`);
    }
    fireEvent.click(button);
}

async function openQuestion(): Promise<HTMLElement> {
    press('Account verwijderen');
    return screen.findByRole('alertdialog');
}

function confirmIn(question: HTMLElement): void {
    fireEvent.click(
        within(question).getByRole('button', { name: 'Account verwijderen' }),
    );
}

beforeEach(() => {
    vi.stubGlobal('location', { ...window.location, reload: vi.fn() });
    render(<OwnData />);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('OwnData', () => {
    it('says that a mail is on its way for a copy', async () => {
        submitPrivacy.mockResolvedValue({
            kind: PrivacyKind.Copy,
            waitsForOrders: false,
        });
        press('Vraag een kopie van je gegevens aan');
        await waitFor(() =>
            expect(screen.getByRole('status').textContent).toContain(
                'om je kopie aan te vragen',
            ),
        );
        expect(submitPrivacy).toHaveBeenCalledWith({ kind: PrivacyKind.Copy });
        expect(document.activeElement).toBe(screen.getByRole('status'));
    });

    it('keeps the place of the answer known while it is empty', () => {
        expect(screen.getByRole('status').className).not.toContain('hidden');
    });

    it('loads the page again when the session is over', async () => {
        submitPrivacy.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        press('Vraag een kopie van je gegevens aan');
        await waitFor(() =>
            expect(window.location.reload).toHaveBeenCalledOnce(),
        );
        expect(showMessage).not.toHaveBeenCalled();
    });

    it('first asks and names what stays and why', async () => {
        const question = await openQuestion();
        expect(question.textContent).toContain('7 jaar voor de belasting');
        expect(submitPrivacy).not.toHaveBeenCalled();
    });

    it('asks nothing after cancelling', async () => {
        const question = await openQuestion();
        fireEvent.click(
            within(question).getByRole('button', { name: 'Annuleren' }),
        );
        await waitFor(() =>
            expect(screen.queryByRole('alertdialog')).toBeNull(),
        );
        expect(submitPrivacy).not.toHaveBeenCalled();
    });

    it('says that an open order comes first', async () => {
        submitPrivacy.mockResolvedValue({
            kind: PrivacyKind.Erase,
            waitsForOrders: true,
        });
        confirmIn(await openQuestion());
        const answer = await screen.findByText(/Er loopt nog een bestelling/);
        await waitFor(() => {
            expect(screen.queryByRole('alertdialog')).toBeNull();
            expect(document.activeElement).toBe(answer);
        });
        expect(submitPrivacy).toHaveBeenCalledWith({
            kind: PrivacyKind.Erase,
        });
    });

    it('never says that a mail was sent after a refusal', async () => {
        submitPrivacy.mockResolvedValue({
            code: ProblemCode.MailLimit,
            values: { period: MailLimitPeriod.Day },
        });
        press('Vraag een kopie van je gegevens aan');
        await waitFor(() => expect(showMessage).toHaveBeenCalledOnce());
        expect(screen.queryByText(/Je ontvangt een/)).toBeNull();
    });

    it('has a question and a form that need no scripts', () => {
        const form = document.querySelector('details form');
        expect(form?.textContent).toContain('7 jaar voor de belasting');
        expect(form?.querySelector('button')?.type).toBe('submit');
    });
});
