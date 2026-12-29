import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { packageToOrder } from '~/features/dish/package-choices';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';
import { OrderButton } from '~/features/menu/order-button';

const { addDish, addPackage, openWindow, seePackage, visitor } = vi.hoisted(
    () => ({
        addDish: vi.fn(),
        addPackage: vi.fn(),
        openWindow: vi.fn(),
        seePackage: vi.fn((address: string) => ({ address })),
        visitor: { mayOrder: true },
    }),
);

vi.mock('~/features/dish/open-window', () => ({
    followWindow: vi.fn(),
    OPENER_MARK: 'data-order-opener',
    openWindow,
    prepareWindow: vi.fn(),
    seePackage,
    WindowKind: { Dish: 'dish', Package: 'package' },
}));
vi.mock('~/features/menu/visitor', () => ({ useVisitor: () => visitor }));

const COLA = sampleDish('cola');
const PIZZA = sampleDish('pizza', {
    choiceGroups: [sampleGroup('size', [sampleChoice('large')])],
});
const PACKAGE = packageToOrder(
    samplePackage({
        items: [{ dishId: 'pizza', id: 'item', pieces: 1, position: 0 }],
    }),
    [PIZZA],
);

const actions: OrderActions = {
    addDish,
    addDishWithoutScripts: vi.fn(),
    addPackage,
    amountOf: () => 0,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => 0,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount: vi.fn(),
    totalOf: () => ({ cents: null, isWaiting: false }),
};

async function press(props: ComponentProps<typeof OrderButton>) {
    render(
        <OrderActionsContext value={stillActions(actions)}>
            <OrderButton {...props} />
        </OrderActionsContext>,
    );
    const button = screen.getByRole('button');
    await act(async () => {
        fireEvent.click(button);
    });
    return button;
}

beforeEach(() => {
    vi.clearAllMocks();
    visitor.mayOrder = true;
});

describe('the order button', () => {
    it('opens the window for a dish without choices too', async () => {
        const opener = await press({ dish: COLA });
        expect(openWindow).toHaveBeenCalledWith({
            address: 'cola',
            kind: 'dish',
            opener,
            startChoiceId: undefined,
        });
        expect(addDish).not.toHaveBeenCalled();
    });

    it('opens the window at the pressed size', async () => {
        const opener = await press({ dish: PIZZA, startChoiceId: 'large' });
        expect(openWindow).toHaveBeenCalledWith({
            address: 'pizza',
            kind: 'dish',
            opener,
            startChoiceId: 'large',
        });
    });

    it('opens a package only when something must be chosen', async () => {
        const button = await press({ offered: PACKAGE });
        expect(button.textContent).toContain('Stel samen');
        expect(openWindow).toHaveBeenCalledOnce();
    });

    it('brings its picture to the package window', async () => {
        const opener = await press({ offered: PACKAGE, picture: 'tas' });
        expect(openWindow).toHaveBeenCalledWith({
            address: 'samen',
            kind: 'package',
            opener,
            picture: 'tas',
        });
    });

    it('lets the server name the dish that is off', async () => {
        await press({
            offered: { ...PACKAGE, available: false },
        });
        expect(openWindow).not.toHaveBeenCalled();
        expect(addPackage).toHaveBeenCalledWith(
            {
                items: [{ choices: [], itemId: 'item' }],
                packageId: 'samen',
                pieces: 1,
            },
            { address: 'samen' },
        );
    });

    it('is not there while ordering is off', () => {
        visitor.mayOrder = false;
        render(
            <OrderActionsContext value={stillActions(actions)}>
                <OrderButton dish={COLA} />
            </OrderActionsContext>,
        );
        expect(screen.queryByRole('button')).toBeNull();
    });
});
