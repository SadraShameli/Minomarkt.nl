import { ProblemCode } from '@minomarkt/shared/problems';
import type { Term } from '@minomarkt/shared/shapes/choices';
import {
    AllergenConsent,
    type OwnAllergens,
} from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { AllergenSettings } from '~/features/account/preferences/allergen-settings';
import {
    CONSENT_NOTE,
    CONSENT_QUESTION,
} from '~/features/account/preferences/allergen-texts';

const { keepAllergens, showMessage, submitAllergens } = vi.hoisted(() => ({
    keepAllergens: vi.fn(),
    showMessage: vi.fn(),
    submitAllergens: vi.fn(),
}));

<<<<<<<< HEAD:apps/web/tests/features/dish/allergen-settings.test.tsx
vi.mock('~/features/account/frame/native-checkbox', () => ({
    NativeCheckbox: () => null,
}));
vi.mock('~/features/dish/allergen-action', () => ({ submitAllergens }));
========
vi.mock('~/features/account/preferences/allergen-action', () => ({
    submitAllergens,
}));
>>>>>>>> 26ef464c8f0f0c5934c45e369da4e8348d71c716:apps/web/tests/features/account/preferences/allergen-settings.test.tsx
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
    render(<AllergenSettings allergens={[GLUTEN, MILK]} own={own} />);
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

async function withdraw(): Promise<void> {
    const button = screen.getByRole('button', {
        name: 'Toestemming intrekken',
    });
    const form = document.getElementById(button.getAttribute('form') ?? '');
    if (form === null) {
        throw new Error('The button to withdraw has no form.');
    }
    await act(async () => {
        fireEvent.submit(form);
    });
}

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

it('asks for consent first and sends nothing without it', async () => {
    show({ allergens: [], consent: AllergenConsent.None });
    expect(isChecked(CONSENT_QUESTION)).toBe(false);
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
    fireEvent.click(screen.getByRole('checkbox', { name: CONSENT_QUESTION }));
    fireEvent.click(screen.getByText('Melk'));
    await press('Allergenen opslaan');
    expect(submitAllergens).toHaveBeenCalledExactlyOnceWith({
        allergenIds: ['milk'],
        consent: true,
        consentText: `${CONSENT_QUESTION} ${CONSENT_NOTE}`,
    });
    expect(keepAllergens).toHaveBeenCalledWith([MILK]);
    expect(
        screen.queryByRole('checkbox', { name: CONSENT_QUESTION }),
    ).toBeNull();
});

it('withdraws at once and says so', async () => {
    submitAllergens.mockResolvedValue({
        allergens: [],
        consent: AllergenConsent.None,
    });
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    await withdraw();
    expect(submitAllergens).toHaveBeenCalledWith({ consent: false });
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
    await withdraw();
    expect(keepAllergens).not.toHaveBeenCalled();
    expect(isChecked('Melk')).toBe(true);
});
