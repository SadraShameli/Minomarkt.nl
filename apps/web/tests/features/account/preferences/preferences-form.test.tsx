import { ProblemCode } from '@minomarkt/shared/problems';
import { NewsletterChange } from '@minomarkt/shared/values/people';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PreferencesForm } from '~/features/account/preferences/preferences-form';

const mocks = vi.hoisted(() => ({
    keepDraft: vi.fn(),
    refresh: vi.fn(),
    showMessage: vi.fn(),
    submitPreferences: vi.fn(),
    takeDraft: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('~/features/account/form-draft', () => ({
    keepDraft: mocks.keepDraft,
    takeDraft: mocks.takeDraft,
    useDraftKeeper: () => ({ current: null }),
}));
vi.mock('~/features/account/preferences/actions', () => ({
    submitPreferences: mocks.submitPreferences,
}));

const MESSAGES = { newsletter: false, reminder: true, reviewRequest: true };
const SAVED = { ...MESSAGES, pickupTime: null };

const isOn = (name: string) =>
    screen.getByRole('switch', { name }).getAttribute('aria-checked');
const time = () =>
    screen.getByLabelText<HTMLSelectElement>('Voorkeur afhaaltijd');

function show(isNewsletterOn = true): void {
    render(
        <PreferencesForm
            account={{
                customerId: 'cus_1',
                messages: MESSAGES,
                pickupTime: null,
                pickupTimes: ['17:30', '18:00'],
            }}
            isNewsletterOn={isNewsletterOn}
            slotMinutes={30}
        />,
        { wrapper: WithQuery },
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('switch', { name }));
}

async function save(): Promise<void> {
    await act(async () => {
        fireEvent.click(
            screen.getByRole('button', { name: 'Voorkeuren opslaan' }),
        );
    });
}

const reload = vi.fn();

beforeEach(() => {
    mocks.takeDraft.mockReturnValue(null);
    mocks.submitPreferences.mockResolvedValue({
        newsletterChange: null,
        saved: SAVED,
    });
    vi.stubGlobal('location', { reload });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('PreferencesForm', () => {
    it('sends only what changed and shows what was saved', async () => {
        mocks.submitPreferences.mockResolvedValue({
            newsletterChange: null,
            saved: { ...SAVED, pickupTime: '18:00', reminder: false },
        });
        show();
        press('Afhaalherinnering');
        fireEvent.change(time(), { target: { value: '18:00' } });
        await save();

        expect(mocks.submitPreferences).toHaveBeenCalledWith({
            changes: { pickupTime: '18:00', reminder: false },
            owner: 'cus_1',
        });
        expect(isOn('Afhaalherinnering')).toBe('false');
        expect(time().value).toBe('18:00');
        expect(mocks.showMessage).toHaveBeenCalledWith({
            kind: 'success',
            text: 'Voorkeuren opgeslagen.',
        });
    });

    it.each([
        [NewsletterChange.On, 'success', 'Voorkeuren opgeslagen.'],
        [NewsletterChange.Invited, 'info', 'Klik op de link'],
        [NewsletterChange.Busy, 'info', 'Zet de nieuwsbrief morgen opnieuw'],
        [NewsletterChange.Failed, 'error', 'is niet gelukt'],
    ])('explains the answer "%s"', async (newsletterChange, kind, text) => {
        const newsletter = newsletterChange === NewsletterChange.On;
        mocks.submitPreferences.mockResolvedValue({
            newsletterChange,
            saved: { ...SAVED, newsletter },
        });
        show();
        press('Nieuwsbrief');
        await save();

        const shown: unknown = expect.stringContaining(text);
        expect(mocks.showMessage).toHaveBeenCalledWith(
            expect.objectContaining({ kind, text: shown }),
        );
        expect(isOn('Nieuwsbrief')).toBe(String(newsletter));
    });

    it('hides the newsletter when the shop has it off', () => {
        show(false);
        expect(
            screen.queryByRole('switch', { name: 'Nieuwsbrief' }),
        ).toBeNull();
        expect(screen.getAllByRole('switch')).toHaveLength(2);
    });

    it('shows each time with its end', () => {
        show();
        expect([...time().options].map(({ text }) => text)).toEqual([
            'Geen voorkeur',
            '17:30–18:00',
            '18:00–18:30',
        ]);
    });

    it('keeps the choices when saving fails', async () => {
        mocks.submitPreferences.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        show();
        press('Beoordelingsverzoeken');
        await save();

        expect(isOn('Beoordelingsverzoeken')).toBe('false');
        expect(mocks.showMessage).toHaveBeenCalledWith(
            expect.objectContaining({ kind: 'error' }),
        );
    });

    it('keeps the choices for after signing in again', async () => {
        mocks.submitPreferences.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        show();
        press('Afhaalherinnering');
        await save();

        expect(mocks.keepDraft).toHaveBeenCalledWith(
            { address: '/account/voorkeuren/', customerId: 'cus_1' },
            { reminder: false },
        );
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('gives those choices back', () => {
        mocks.takeDraft.mockReturnValue({
            pickupTime: '18:00',
            reminder: false,
        });
        show();

        expect(isOn('Afhaalherinnering')).toBe('false');
        expect(time().value).toBe('18:00');
    });
});

it('is not left with a changed preference without a question', async () => {
    const closesAtOnce = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    show();
    press('Afhaalherinnering');
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(false);
    press('Afhaalherinnering');
    expect(closesAtOnce()).toBe(true);
});
