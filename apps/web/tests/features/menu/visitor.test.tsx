import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UNTIL_BROWSER_CLOSES, writeCookie } from '~/features/consent/choice';
import { useVisitor, VisitorProvider } from '~/features/menu/visitor';

const { readVisitorLists, usePathname } = vi.hoisted(() => ({
    readVisitorLists: vi.fn(),
    usePathname: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname }));
vi.mock('~/features/menu/actions', () => ({ readVisitorLists }));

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
    allergens: [term('gluten')],
    customerId: 'cus_1',
    savedDishIds: ['pizza'],
};

function renderVisitor(
    isOrderingOn = true,
    readOrdering?: () => Promise<boolean>,
) {
    return renderHook(() => useVisitor(), {
        wrapper: ({ children }: { children: ReactNode }) => (
            <VisitorProvider
                isOrderingOn={isOrderingOn}
                readOrdering={readOrdering}
            >
                {children}
            </VisitorProvider>
        ),
    });
}

function markSignedIn(isSignedIn: boolean): void {
    writeCookie('mino_signed_in', '1', isSignedIn ? UNTIL_BROWSER_CLOSES : -1);
}

function comeBack(): void {
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

beforeEach(() => {
    markSignedIn(true);
    usePathname.mockReturnValue('/menu/');
    readVisitorLists.mockResolvedValue(LISTS);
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
        expect(readVisitorLists).not.toHaveBeenCalled();
    });

    it('is known after signing in in the same tab', async () => {
        const { result } = renderVisitor();
        markSignedIn(true);
        await act(() => result.current.reload());
        expect(result.current.isSignedIn).toBe(true);
        markSignedIn(false);
        await act(() => result.current.reload());
        expect(result.current.isSignedIn).toBe(false);
        expect(result.current.allergens).toEqual([]);
        expect(readVisitorLists).toHaveBeenCalledOnce();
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
        readVisitorLists.mockResolvedValue(null);
        comeBack();
        await waitFor(() => expect(result.current.isSignedIn).toBe(false));
        expect(result.current.allergens).toEqual([]);
        expect(result.current.savedDishIds).toEqual([]);
    });

    it('reads again when the window gets the focus', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        readVisitorLists.mockResolvedValue(null);
        act(() => {
            window.dispatchEvent(new Event('focus'));
        });
        await waitFor(() => expect(result.current.isSignedIn).toBe(false));
    });

    it('keeps the warnings when a list has no answer', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        readVisitorLists.mockResolvedValue({
            allergens: null,
            customerId: 'cus_1',
            savedDishIds: [],
        });
        comeBack();
        await waitFor(() => expect(result.current.savedDishIds).toEqual([]));
        expect(result.current.allergens).toEqual(LISTS.allergens);
    });

    it('keeps nothing of the customer before', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        readVisitorLists.mockResolvedValue({
            allergens: null,
            customerId: 'cus_2',
            savedDishIds: null,
        });
        comeBack();
        await waitFor(() => expect(result.current.customerId).toBe('cus_2'));
        expect(result.current.allergens).toEqual([]);
        expect(result.current.savedDishIds).toEqual([]);
    });

    it('changes nothing while it is unknown whose they are', async () => {
        const { result } = renderVisitor();
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        readVisitorLists.mockResolvedValue({
            allergens: [],
            customerId: null,
            savedDishIds: [],
        });
        await act(() => result.current.reload());
        expect(result.current.customerId).toBe('cus_1');
        expect(result.current.savedDishIds).toEqual(['pizza']);
    });

    it('keeps a heart that was pressed while reading', async () => {
        const reading = Promise.withResolvers<typeof LISTS>();
        readVisitorLists.mockReturnValue(reading.promise);
        const { result } = renderVisitor();
        act(() => result.current.keepSavedDishes(['pizza', 'wrap']));
        await act(async () => {
            reading.resolve(LISTS);
            await reading.promise;
        });
        expect(result.current.savedDishIds).toEqual(['pizza', 'wrap']);
        expect(result.current.allergens).toEqual(LISTS.allergens);
    });

    it('ignores an old answer that arrives late', async () => {
        const old = Promise.withResolvers<typeof LISTS>();
        readVisitorLists.mockReturnValueOnce(old.promise);
        readVisitorLists.mockResolvedValueOnce(null);
        const { result } = renderVisitor();
        await act(() => result.current.reload());
        await act(async () => {
            old.resolve(LISTS);
            await old.promise;
        });
        expect(result.current.isSignedIn).toBe(false);
    });
});

describe('may this visitor order', () => {
    it('asks nothing while ordering is on', () => {
        const readOrdering = vi.fn();
        const { result } = renderVisitor(true, readOrdering);
        expect(result.current.mayOrder).toBe(true);
        expect(readOrdering).not.toHaveBeenCalled();
    });

    it('says no without somebody to ask', async () => {
        const { result } = renderVisitor(false);
        await waitFor(() => expect(result.current.isSignedIn).toBe(true));
        expect(result.current.mayOrder).toBe(false);
    });

    it('asks once per page and follows the answer', async () => {
        const readOrdering = vi.fn().mockResolvedValue(true);
        const { rerender, result } = renderVisitor(false, readOrdering);
        await waitFor(() => expect(result.current.mayOrder).toBe(true));
        rerender();
        expect(readOrdering).toHaveBeenCalledTimes(1);
        usePathname.mockReturnValue('/producten/');
        rerender();
        await waitFor(() => expect(readOrdering).toHaveBeenCalledTimes(2));
    });
});
