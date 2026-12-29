import { ProblemCode } from '@minomarkt/shared/problems';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { OwnAllergens } from '@minomarkt/shared/shapes/own-dishes';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { useQuery } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { AllergenSettings } from '~/features/account/preferences/allergen-settings';
import { ownAllergens } from '~/features/menu/visitor-query';
import { account } from '~/lib/i18n/messages/nl/account';
import { createQueryClient } from '~/lib/query/query-client';

const { showMessage, submitAllergens } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitAllergens: vi.fn(),
}));

vi.mock('~/features/account/server/actions', () => ({
    submitAllergens,
}));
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

const OWN = ownAllergens('cus_1', Locale.Dutch);

let client = createQueryClient();

function Settings() {
    const { data } = useQuery(OWN);
    return (
        data && (
            <AllergenSettings
                allergens={[GLUTEN, MILK]}
                customerId="cus_1"
                own={data}
            />
        )
    );
}

function show(own: OwnAllergens): void {
    client = createQueryClient();
    client.setQueryData(OWN.queryKey, own);
    render(
        <WithQuery client={client}>
            <Settings />
        </WithQuery>,
    );
}

const warned = () => client.getQueryData(OWN.queryKey)?.allergens;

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
    await act(async () => vi.dynamicImportSettled());
}

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

it('saves at once, with the text that was shown', async () => {
    submitAllergens.mockResolvedValue({
        allergens: [MILK],
        consent: AllergenConsent.Given,
    });
    show({ allergens: [], consent: AllergenConsent.None });
    fireEvent.click(screen.getByText('Melk'));
    await press('Allergenen opslaan');
    expect(submitAllergens).toHaveBeenCalledExactlyOnceWith(
        {
            allergenIds: ['milk'],
            consent: true,
            consentText: account.allergens.text,
        },
        'cus_1',
    );
    expect(warned()).toEqual([MILK]);
    expect(
        screen.getByRole('button', { name: 'Toestemming intrekken' }),
    ).toBeDefined();
});

it('withdraws at once and says so', async () => {
    submitAllergens.mockResolvedValue({
        allergens: [],
        consent: AllergenConsent.None,
    });
    show({ allergens: [MILK], consent: AllergenConsent.Given });
    await press('Toestemming intrekken');
    expect(submitAllergens).toHaveBeenCalledWith({ consent: false }, 'cus_1');
    expect(warned()).toEqual([]);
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
    expect(warned()).toEqual([MILK]);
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
    expect(warned()).toEqual([MILK]);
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
