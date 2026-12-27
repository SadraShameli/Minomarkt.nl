import { ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PageOf } from '~/features/account/frame/page-owner';
import { AllergenConsentCard } from '~/features/account/preferences/allergen-consent';

const { keepAllergens, refresh, showMessage, submitAllergens } = vi.hoisted(
    () => ({
        keepAllergens: vi.fn(),
        refresh: vi.fn(),
        showMessage: vi.fn(),
        submitAllergens:
            vi.fn<(wish: { readonly consentText?: string }) => unknown>(),
    }),
);

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage,
}));
vi.mock('~/features/account/server/actions', () => ({
    submitAllergens,
}));
vi.mock('~/features/menu', () => ({ useVisitor: () => ({ keepAllergens }) }));

function allergen(id: string, name: string) {
    return {
        address: name.toLowerCase(),
        id,
        kind: TermKind.Allergen,
        name,
        position: 0,
        text: '',
    };
}

const ALLERGENS = [allergen('one', 'Noten'), allergen('two', 'Melk')];

function show(owner = 'cus_1'): void {
    render(
        <main>
            <h1>Hallo</h1>
            <PageOf customerId={owner}>
                <AllergenConsentCard
                    allergens={ALLERGENS}
                    customerId="cus_1"
                />
            </PageOf>
        </main>,
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the question about allergens that moved', () => {
    it('names them and saves nothing by itself', () => {
        show();
        expect(screen.getByText(/Noten, Melk/)).toBeDefined();
        expect(submitAllergens).not.toHaveBeenCalled();
    });

    it('shows them on no page of somebody else', () => {
        show('cus_2');
        expect(screen.queryByRole('region')).toBeNull();
    });

    it('keeps them with the text that was shown', async () => {
        submitAllergens.mockResolvedValue({
            allergens: ALLERGENS,
            consent: AllergenConsent.Given,
        });
        show();
        press('Ja, bewaar ze');
        await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
        const wish = submitAllergens.mock.calls[0]?.[0];
        expect(wish).toMatchObject({
            allergenIds: ['one', 'two'],
            consent: true,
        });
        expect(wish?.consentText).toContain('Dit zijn gezondheidsgegevens');
        await waitFor(() => expect(screen.queryByRole('region')).toBeNull());
        expect(document.activeElement?.tagName).toBe('H1');
    });

    it('removes them, so nothing warns any more', async () => {
        submitAllergens.mockResolvedValue({
            allergens: [],
            consent: AllergenConsent.None,
        });
        show();
        press('Nee, verwijder ze');
        await waitFor(() => expect(keepAllergens).toHaveBeenCalledWith([]));
        expect(submitAllergens).toHaveBeenCalledExactlyOnceWith(
            { consent: false },
            'cus_1',
        );
        expect(showMessage).toHaveBeenCalledWith({
            kind: 'success',
            text: 'Je allergenen zijn verwijderd. We waarschuwen je niet meer.',
        });
    });

    it('says that you have to log in when the session is over', async () => {
        submitAllergens.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        show();
        press('Ja, bewaar ze');
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'error',
                text: 'Je bent niet meer ingelogd. Log opnieuw in en probeer het nog een keer.',
            }),
        );
    });

    it('stays after a refusal', async () => {
        submitAllergens.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        show();
        press('Ja, bewaar ze');
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'error',
                text: 'Er ging iets mis. Probeer het opnieuw.',
            }),
        );
        expect(screen.getByRole('region')).toBeDefined();
    });
});
