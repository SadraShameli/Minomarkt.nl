import { stillActions } from '@minomarkt/web/tests/still-actions';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
    type OrderActions,
    OrderActionsContext,
    useOrderActions,
} from '~/features/menu/order-actions';

const actions: OrderActions = {
    addDish: vi.fn(),
    addDishWithoutScripts: vi.fn(),
    changeDish: vi.fn(),
    addPackage: vi.fn(),
    changePackage: vi.fn(),
    setAmount: vi.fn(),
    totalOf: () => ({ cents: null, isWaiting: false }),
    amountOf: () => 2,
    countOf: () => 3,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
};

describe('useOrderActions', () => {
    it('gives the actions of the cart', () => {
        const { result } = renderHook(() => useOrderActions(), {
            wrapper: ({ children }) => (
                <OrderActionsContext value={stillActions(actions)}>
                    {children}
                </OrderActionsContext>
            ),
        });

        expect(result.current).toBe(actions);
    });

    it('gives an error without a cart around it', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);

        expect(() => renderHook(() => useOrderActions())).toThrow(
            'useOrderActions needs the provider of the cart.',
        );
    });
});
