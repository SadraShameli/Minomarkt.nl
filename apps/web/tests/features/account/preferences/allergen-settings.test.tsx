import { ProblemCode } from '@minomarkt/shared/problems';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { OwnAllergens } from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { AllergenSettings } from '~/features/account/preferences/allergen-settings';
import { account } from '~/lib/i18n/messages/nl/account';

const { keepAllergens, showMessage, submitAllergens } = vi.hoisted(() => ({
    keepAllergens: vi.fn(),
    showMessage: vi.fn(),
    submitAllergens: vi.fn(),
}));

vi.mock('~/features/account/server/actions', () => ({
    submitAllergens,
}));
vi.mock('~/features/menu', () => ({ useVisitor: () => ({ keepAllergens }) }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Success: 'success' },
    showMessage,
}));

function term(id: string, name: string): Term {
    return {
        address: id,
        id,
        kind: TermKind.Allergen,
        name,
        position: 0,
        text: '',
    };
}

const MILK = term('milk', 'Melk');
const GLUTEN = term('gluten', 'Gluten');

function show(own: OwnAllergens): void {
    render(
        <AllergenSettings
            allergens={[GLUTEN, MILK]}
            customerId="cus_1"
            own={own}
        />,
    );
}

function isChecked(name: string): boolean {
    return (
        screen.getByRole('checkbox', { name }).getAttribute('aria-checked') ===
        'true'
    );
}

async function press(name: string): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
    });
}

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

it('asks for consent first and sends nothing without it', async () => {
    show({ allergens: [], consent: AllergenConsent.None });
    expect(isChecked(account.allergens.consent)).toBe(false);
    fireEvent.click(screen.getByText('Melk'));
    await press('Allergenen opslaan');
    expect(submitAllergens).not.toHaveBeenCalled();
    expect(screen.getByText(/Geef eerst toestemming/)).toBeDefined();
    expect(isChecked('Melk')).toBe(true);
});

it('saves after a yes, with the text that was shown', async () => {
    submitAllergens.mockResolvedValue({
        allergens: [MILK],
        consent: AllergenConsent.Given,
    });
    show({ allergens: [], consent: AllergenConsent.None });
    fireEvent.click(
        screen.getByRole('checkbox', { name: account.allergens.consent }),
    );
    fireEvent.click(screen.getByText('Melk'));
    await press('Allergenen opslaan');
    expect(submitAllergens).toHaveBeenCalledExactlyOnceWith(
        {
            allergenIds: ['milk'],
            consent: true,
            consentText: account.allergens.consent,
        },
        'cus_1',
    );
    expect(keepAllergens).toHaveBeenCalledWith([MILK]);
    expect(
        screen.queryByRole('checkbox', { name: account.allergens.consent }),
    ).toBeNull();
});

it('withdraws at once and says so', async () => {
    submitAllergens.mockResolvedValue({
        allergens: [],
        consent: AllergenConsent.None,
    });
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    await press('Toestemming intrekken');
    expect(submitAllergens).toHaveBeenCalledWith({ consent: false }, 'cus_1');
    expect(keepAllergens).toHaveBeenCalledWith([]);
    expect(showMessage).toHaveBeenCalledWith({
        kind: 'success',
        text: 'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
    });
    expect(isChecked('Melk')).toBe(false);
    expect(
        screen.queryByRole('button', { name: 'Toestemming intrekken' }),
    ).toBeNull();
});

it('keeps the warnings when the shop refuses', async () => {
    submitAllergens.mockResolvedValue({
        code: ProblemCode.NotAllowed,
        values: {},
    });
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    await press('Toestemming intrekken');
    expect(keepAllergens).not.toHaveBeenCalled();
    expect(isChecked('Melk')).toBe(true);
});

it('says that somebody else is signed in', async () => {
    submitAllergens.mockResolvedValue({
        code: ProblemCode.ChangedMeanwhile,
        values: {},
    });
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    await press('Allergenen opslaan');
    expect(showMessage).toHaveBeenCalledExactlyOnceWith({
        kind: 'error',
        text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
    });
    expect(keepAllergens).not.toHaveBeenCalled();
});

it('is not left with changed allergens without a question', async () => {
    const closesAtOnce = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    fireEvent.click(screen.getByText('Gluten'));
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(false);
    fireEvent.click(screen.getByText('Gluten'));
    expect(closesAtOnce()).toBe(true);
    fireEvent.click(screen.getByText('Gluten'));
    submitAllergens.mockResolvedValue({
        allergens: [MILK, GLUTEN],
        consent: AllergenConsent.Given,
    });
    await press('Allergenen opslaan');
    expect(closesAtOnce()).toBe(true);
});
