import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { AllergenConsent } from '@minomarkt/shared/values/people';
import { answered } from '@minomarkt/web/tests/answered';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UNTIL_BROWSER_CLOSES, writeCookie } from '~/features/consent/choice';
import { useVisitor, VisitorProvider } from '~/features/menu/visitor';
import { savedDishes } from '~/features/menu/visitor-query';
import { createQueryClient } from '~/lib/query/query-client';

const { askOrdering, askVisitor, usePathname } = vi.hoisted(() => ({
    askOrdering: vi.fn(),
    askVisitor: vi.fn(),
    usePathname: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('~/features/menu/ask-visitor', () => ({ askOrdering, askVisitor }));

function term(id: string, kind: Term['kind'] = TermKind.Allergen): Term {
    return {
        address: id,
        id,
        kind,
        name: id,
        position: 1,
        text: '',
    };
}

const LISTS = {
    allergens: { allergens: [term('gluten')], consent: AllergenConsent.Given },
    customerId: 'cus_1',
    savedDishIds: ['pizza'],
};

const GUEST = { allergens: null, customerId: null, savedDishIds: null };

let client = createQueryClient();

function renderVisitor(isOrderingOn = true) {
    client = createQueryClient();
    return renderHook(() => useVisitor(), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <WithQuery client={client}>
                <VisitorProvider isOrderingOn={isOrderingOn}>
                    {children}
                </VisitorProvider>
            </WithQuery>
        ),
    });
}

function markSignedIn(isSignedIn: boolean, mark = 'first'): void {
    writeCookie('mino_signed_in', mark, isSignedIn ? UNTIL_BROWSER_CLOSES : -1);
}

function comeBack(): void {
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

beforeEach(() => {
    markSignedIn(true);
    usePathname.mockReturnValue('/menu/');
    askVisitor.mockResolvedValue(LISTS);
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

describe('a guest', () => {
    beforeEach(() => {
        markSignedIn(false);
    });

    it('causes no request, also after coming back', () => {
        const { result } = renderVisitor();
        comeBack();
        expect(result.current.isSignedIn).toBe(false);
        expect(askVisitor).not.toHaveBeenCalled();
    });

    it('is known after signing in in the same tab', async () => {
        const { result } = renderVisitor();
        await answered();
        markSignedIn(true);
        await act(() => result.current.reload());
        await answered();
        expect(result.current.isSignedIn).toBe(true);
        markSignedIn(false);
        await act(() => result.current.reload());
        await answered();
        expect(result.current.isSignedIn).toBe(false);
        expect(result.current.allergens).toEqual([]);
        expect(askVisitor).toHaveBeenCalledOnce();
    });
});

describe('the lists of a visitor', () => {
    it('starts as a guest and follows the answer', async () => {
        const { result } = renderVisitor();
        expect(result.current.isSignedIn).toBe(false);
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        expect(result.current.savedDishIds).toEqual(['pizza']);
    });

    it('names only the allergens that both have', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        const terms = [
            term('gluten'),
            term('melk'),
            term('kaas', TermKind.Ingredient),
        ];
        expect(result.current.conflictsOf({ terms })).toEqual(['gluten']);
        expect(result.current.conflictsOf({ terms: [] })).toEqual([]);
    });

    it('forgets everything after signing out in another tab', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        askVisitor.mockResolvedValue(GUEST);
        comeBack();
        await waitFor(() => expect(result.current.isSignedIn).toBe(false));
        expect(result.current.allergens).toEqual([]);
        expect(result.current.savedDishIds).toEqual([]);
    });

    it('reads again when the window gets the focus', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        askVisitor.mockResolvedValue(GUEST);
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await waitFor(() => expect(result.current.isSignedIn).toBe(false));
    });

    it('keeps the warnings when a list has no answer', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        askVisitor.mockResolvedValue({
            allergens: null,
            customerId: 'cus_1',
            savedDishIds: [],
        });
        comeBack();
        await waitFor(() => expect(result.current.savedDishIds).toEqual([]));
        expect(result.current.allergens).toEqual(LISTS.allergens.allergens);
    });

    it('keeps nothing of the customer before', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        askVisitor.mockResolvedValue({
            allergens: null,
            customerId: 'cus_2',
            savedDishIds: null,
        });
        comeBack();
        await waitFor(() => expect(result.current.customerId).toBe('cus_2'));
        expect(result.current.allergens).toEqual([]);
        expect(result.current.savedDishIds).toEqual([]);
    });

    it('changes nothing when the shop gives no answer', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        askVisitor.mockRejectedValue(new Error('The site got status 503.'));
        await act(() => result.current.reload());
        expect(result.current.customerId).toBe('cus_1');
        expect(result.current.savedDishIds).toEqual(['pizza']);
    });

    it('keeps a heart that was pressed while reading', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        const reading = Promise.withResolvers<typeof LISTS>();
        askVisitor.mockReturnValue(reading.promise);
        comeBack();
        await answered();
        expect(askVisitor).toHaveBeenCalledTimes(2);
        act(() => {
            client.setQueryData(savedDishes('cus_1').queryKey, [
                'pizza',
                'wrap',
            ]);
        });
        await act(async () => {
            reading.resolve(LISTS);
            await reading.promise;
        });
        await answered();
        expect(result.current.savedDishIds).toEqual(['pizza', 'wrap']);
    });

    it('asks again when somebody else signed in while it was asking', async () => {
        const old = Promise.withResolvers<typeof LISTS>();
        askVisitor.mockReturnValueOnce(old.promise);
        askVisitor.mockResolvedValueOnce({ ...LISTS, customerId: 'cus_2' });
        const { result } = renderVisitor();
        await act(async () => vi.dynamicImportSettled());
        markSignedIn(true, 'second');
        await act(async () => {
            old.resolve(LISTS);
            await old.promise;
        });
        await waitFor(() => expect(result.current.customerId).toBe('cus_2'));
        expect(askVisitor).toHaveBeenCalledTimes(2);
    });

    it('throws away everything of the person before', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        client.setQueryData(['person', 'cus_1', 'addresses'], {
            addresses: [],
        });
        client.setQueryData(['everybody', 'invented'], { count: 1 });
        askVisitor.mockResolvedValue({ ...LISTS, customerId: 'cus_2' });
        comeBack();
        await waitFor(() => expect(result.current.customerId).toBe('cus_2'));
        const left = client
            .getQueryCache()
            .getAll()
            .map(({ queryKey }) => queryKey);
        expect(left).not.toContainEqual(['person', 'cus_1', 'addresses']);
        expect(left).toContainEqual(['everybody', 'invented']);
    });
});

describe('may this visitor order', () => {
    it('asks nothing while ordering is on', () => {
        const { result } = renderVisitor();
        expect(result.current.mayOrder).toBe(true);
        expect(askOrdering).not.toHaveBeenCalled();
    });

    it('says no when the shop does', async () => {
        askOrdering.mockResolvedValue({ isAllowed: false });
        const { result } = renderVisitor(false);
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        expect(result.current.mayOrder).toBe(false);
    });

    it('asks once per page and follows the answer', async () => {
        askOrdering.mockResolvedValue({ isAllowed: true });
        const { rerender, result } = renderVisitor(false);
        await waitFor(() => expect(result.current.mayOrder).toBe(true));
        rerender();
        expect(askOrdering).toHaveBeenCalledTimes(1);
        usePathname.mockReturnValue('/producten/');
        rerender();
        await waitFor(() => expect(askOrdering).toHaveBeenCalledTimes(2));
    });
});
