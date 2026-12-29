import { ProblemCode } from '@minomarkt/shared/problems';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
} from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DishWindow } from '~/features/dish/dish-window';
import { ingredientsOf } from '~/features/dish/ingredients';
import { OrderWindow } from '~/features/dish/order-window';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';

const { addDish, reload, visitor } = vi.hoisted(() => ({
    addDish: vi.fn(),
    reload: vi.fn(),
    visitor: {
        allergens: [] as { id: string }[],
        conflicts: [] as string[],
        mayOrder: true,
    },
}));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('next/navigation', () => ({ usePathname: () => '/menu/' }));
vi.mock('~/components/problem-text/cart', () => ({
    cartProblemText: ({ code }: { readonly code: string }) => code,
}));
vi.mock('~/features/measuring', () => ({
    dishItem: vi.fn(),
    measureViewItem: vi.fn(),
}));
vi.mock('~/features/menu/save-dish', () => ({ SaveDish: () => null }));
vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({
        allergens: visitor.allergens,
        conflictsOf: () => visitor.conflicts,
        mayOrder: visitor.mayOrder,
        reload,
    }),
}));

function term(name: string, kind: TermKind): Term {
    return { address: name, id: name, kind, name, position: 0, text: '' };
}

const DISH = sampleDish('kapsalon', {
    choiceGroups: [
        sampleGroup('size', [
            sampleChoice('small', { startAnswer: true }),
            sampleChoice('large', {
                allergens: [term('Melk', TermKind.Allergen)],
                priceCents: 250,
            }),
        ]),
    ],
});

const actions: OrderActions = {
    addDish,
    addDishWithoutScripts: vi.fn(),
    addPackage: vi.fn(),
    amountOf: () => 0,
    changeDish: vi.fn(),
    changePackage: vi.fn(),
    countOf: () => 0,
    isBusy: () => false,
    piecesPerDish: () => new Map(),
    setAmount: vi.fn(),
    totalOf: () => ({ cents: null, isWaiting: false }),
};

function show(onDone = vi.fn(), onRefused = vi.fn()) {
    render(
        <OrderActionsContext value={stillActions(actions)}>
            <OrderWindow isOpen onClose={vi.fn()} opener={null}>
                <DishWindow
                    depositMode={DepositMode.Off}
                    dish={DISH}
                    hasStockAlert={false}
                    onDone={onDone}
                    onRefused={onRefused}
                    startAt={{ current: null }}
                />
            </OrderWindow>
        </OrderActionsContext>,
    );
    return onDone;
}

beforeEach(() => {
    vi.clearAllMocks();
    visitor.allergens = [];
    visitor.conflicts = [];
    visitor.mayOrder = true;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('matchMedia', () => ({
        addEventListener: vi.fn(),
        matches: true,
        removeEventListener: vi.fn(),
    }));
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the dish window', () => {
    it('adds once when the button is pressed twice', async () => {
        addDish.mockResolvedValue({ lines: [] });
        const onDone = show();
        const order = screen.getByRole('button', { name: /^Bestellen/ });
        await act(async () => {
            fireEvent.click(order);
            fireEvent.click(order);
        });

        expect(addDish).toHaveBeenCalledExactlyOnceWith(
            {
                choices: [{ choiceIds: ['small'], groupId: 'size' }],
                dishId: 'kapsalon',
                pieces: 1,
            },
            expect.objectContaining({
                choices: [
                    expect.objectContaining({
                        choiceId: 'small',
                        groupId: 'size',
                    }),
                ],
                id: 'kapsalon',
                name: 'kapsalon',
            }),
        );
        expect(onDone).toHaveBeenCalledOnce();
    });

    it('closes before the shop answers', async () => {
        addDish.mockReturnValue(new Promise(() => undefined));
        const onDone = show();
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: /^Bestellen/ }));
        });
        expect(onDone).toHaveBeenCalledOnce();
    });

    it('gives every choice back after a refusal', async () => {
        addDish.mockResolvedValue({
            code: ProblemCode.DishOff,
            values: { dish: { id: 'kapsalon', name: 'kapsalon' } },
        });
        const onRefused = vi.fn();
        show(vi.fn(), onRefused);
        fireEvent.click(screen.getByRole('radio', { name: /large/ }));
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: /^Bestellen/ }));
        });

        expect(onRefused.mock.lastCall?.[0]).toMatchObject({
            lostGroupId: null,
            offIds: [],
            pieces: 1,
            state: { answers: [{ choiceIds: ['large'], groupId: 'size' }] },
        });
    });

    it('names the group of a choice that went off', async () => {
        const named = (id: string) => ({ id, name: id });
        addDish.mockResolvedValue({
            code: ProblemCode.ChoiceOff,
            values: {
                choice: named('small'),
                dish: named('kapsalon'),
                group: named('size'),
            },
        });
        const onRefused = vi.fn();
        show(vi.fn(), onRefused);
        await act(async () => {
            fireEvent.click(screen.getByRole('button', { name: /^Bestellen/ }));
        });
        expect(onRefused.mock.lastCall?.[0]).toMatchObject({
            lostGroupId: 'size',
            offIds: ['small'],
        });
    });

    it('names an allergen of a choice only to who avoids it', () => {
        show();
        expect(screen.queryByText(/melk/i)).toBeNull();
        cleanup();
        visitor.allergens = [{ id: 'Melk' }];
        show();
        expect(screen.getByText('Bevat melk')).toBeDefined();
        expect(
            screen
                .getByRole('radio', { name: /large/ })
                .getAttribute('aria-disabled'),
        ).toBe('true');
    });

    it('cannot be ordered with an allergen to avoid', () => {
        visitor.conflicts = ['Melk'];
        show();

        expect(screen.queryByRole('button', { name: /^Bestellen/ })).toBeNull();
        expect(
            screen
                .getByRole('link', { name: 'Bekijk alle gerechten' })
                .getAttribute('href'),
        ).toBe('/producten/');
    });
});

describe('the ingredients of a dish', () => {
    const terms = [
        term('Tomaat', TermKind.Ingredient),
        term('Kaas', TermKind.Ingredient),
    ];

    it('leaves them out when the text already is that list', () => {
        expect(
            ingredientsOf({ descriptionIsIngredients: true, terms }, 'nl'),
        ).toBeNull();
        const other = { descriptionIsIngredients: false, terms };
        expect(ingredientsOf(other, 'nl')).toBe('Tomaat, Kaas');
        expect(ingredientsOf(other, 'ar')).toBe('Tomaat، Kaas');
        expect(ingredientsOf({ ...other, terms: [] }, 'nl')).toBeNull();
    });
});
