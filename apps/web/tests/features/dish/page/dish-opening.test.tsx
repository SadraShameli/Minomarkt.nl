import { DishAvailability, TermKind } from '@minomarkt/shared/values/catalogue';
import { DepositMode } from '@minomarkt/shared/values/order';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
} from '@minomarkt/web/tests/sample-dish';
import { stillActions } from '@minomarkt/web/tests/still-actions';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import type { ComponentProps } from 'react';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { mostPieces } from '~/features/dish/page/direct-order';
import { DishOpening, isLongOpening } from '~/features/dish/page/dish-opening';
import {
    type OrderActions,
    OrderActionsContext,
} from '~/features/menu/order-actions';

const { addDish, visitor } = vi.hoisted(() => ({
    addDish: vi.fn(),
    visitor: {
        allergens: [],
        conflictsOf: (): string[] => [],
        isSignedIn: false,
        mayOrder: true,
        savedDishIds: [],
    },
}));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/features/menu/visitor', () => ({ useVisitor: () => visitor }));
vi.mock('~/components/frame/page-bar', () => ({
    PageBar: (props: ComponentProps<'div'>) => <div role="group" {...props} />,
}));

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

const COLA = sampleDish('Cola', { depositCents: 15, priceCents: 250 });

function photo(id: string) {
    return { address: `/${id}.jpg`, alternativeText: '', id };
}

function show(dish = COLA, props = {}): void {
    render(
        <OrderActionsContext value={stillActions(actions)}>
            <DishOpening
                depositMode={DepositMode.Included}
                dish={dish}
                hasReviews
                hasStockAlert={false}
                trail={[{ title: 'Home', url: '/' }]}
                {...props}
            />
        </OrderActionsContext>,
        { wrapper: WithQuery },
    );
}

function pageText(): string {
    return document.body.textContent.replaceAll('\u00A0', ' ');
}

beforeEach(() => {
    addDish.mockResolvedValue({ lines: [] });
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    visitor.mayOrder = true;
    visitor.conflictsOf = () => [];
});

describe('the opening of a dish', () => {
    it('lets the amount change every price', () => {
        show();
        const [more] = screen.getAllByRole('button', { name: 'Verhogen' });
        assert(more);
        fireEvent.click(more);
        expect(pageText()).toContain('€5,00 incl. €0,30 statiegeld');
        const bar = screen.getByRole('group', { name: 'Cola' });
        expect(within(bar).getByText(/5,00/)).toBeDefined();
        for (const amount of screen.getAllByRole('spinbutton')) {
            expect((amount as HTMLInputElement).value).toBe('2');
        }
    });

    it('says that the meat is halal only for the halal diet', () => {
        const term = (address: string, kind: TermKind) => ({
            address,
            id: address,
            kind,
            name: address,
            position: 0,
            text: '',
        });
        show(sampleDish('Pizza', { terms: [term('halal', TermKind.Diet)] }));
        expect(pageText()).toContain('Al ons vlees is halal');
        cleanup();
        show(
            sampleDish('Pizza', {
                terms: [term('halal', TermKind.Ingredient)],
            }),
        );
        expect(pageText()).not.toContain('halal en wordt');
    });

    it('orders the chosen amount at once', async () => {
        show();
        const [amount] = screen.getAllByRole('spinbutton');
        const [order] = screen.getAllByRole('button', { name: /Bestellen/ });
        assert(amount);
        assert(order);
        fireEvent.change(amount, { target: { value: '3' } });
        fireEvent.blur(amount);
        await act(async () => {
            fireEvent.click(order);
        });
        expect(addDish).toHaveBeenCalledExactlyOnceWith(
            { choices: [], dishId: 'Cola', pieces: 3 },
            expect.objectContaining({
                depositCents: 15,
                id: 'Cola',
                name: 'Cola',
                priceCents: 250,
            }),
        );
    });

    it('sends dish and amount with the form itself', () => {
        show();
        const form = document.querySelector('form');
        assert(form);
        const sent = new FormData(form);
        expect(Object.fromEntries(sent)).toEqual({
            dishId: 'Cola',
            pieces: '1',
        });
    });

    it('opens the window for a dish with choices', () => {
        show(
            sampleDish('Pizza', {
                choiceGroups: [sampleGroup('size', [sampleChoice('large')])],
            }),
        );
        const buttons = screen.getAllByRole('button', { name: 'Bestellen' });
        expect(buttons).toHaveLength(2);
        expect(buttons[0]?.getAttribute('aria-haspopup')).toBe('dialog');
        expect(document.querySelector('form')).toBeNull();
    });

    it.each([
        [
            'is sold out',
            () => sampleDish('a', { availability: DishAvailability.SoldOut }),
        ],
        [
            'has no price',
            () =>
                sampleDish('a', {
                    availability: DishAvailability.NoPrice,
                    priceCents: null,
                }),
        ],
        [
            'holds an allergen to avoid',
            () => {
                visitor.conflictsOf = () => ['Gluten'];
                return COLA;
            },
        ],
        [
            'cannot be ordered now',
            () => {
                visitor.mayOrder = false;
                return COLA;
            },
        ],
    ])('leads to all dishes when it %s', (_, makeDish) => {
        show(makeDish());
        const links = screen.getAllByRole('link', {
            name: 'Bekijk alle gerechten',
        });
        expect(links).toHaveLength(2);
        expect(links[0]?.getAttribute('href')).toBe('/producten/');
        expect(screen.queryByRole('button', { name: /Bestellen/ })).toBeNull();
    });

    it('changes the large photo and never leaves it empty', async () => {
        show(sampleDish('Kapsalon', { photos: [photo('one'), photo('two')] }));
        const second = screen.getByRole('button', { name: 'Foto 2' });
        const placeOf = (id: string) =>
            document.querySelector(`[data-photo="${CSS.escape(id)}"]`);
        for (const picture of document.querySelectorAll('img')) {
            picture.decode = () => Promise.resolve();
        }
        for (let press = 0; press < 2; press += 1) {
            await act(async () => {
                fireEvent.click(second);
            });
            expect(second.getAttribute('aria-pressed')).toBe('true');
            expect(placeOf('one')?.hasAttribute('hidden')).toBe(true);
            expect(placeOf('two')?.hasAttribute('hidden')).toBe(false);
        }
    });

    it('leads to the reviews only when there are some', () => {
        const dish = sampleDish('a', { rating: { average: 4.66, count: 3 } });
        show(dish);
        expect(
            screen
                .getByRole('link', { name: /3 beoordelingen/ })
                .getAttribute('href'),
        ).toBe('#reviews');
        cleanup();
        show(dish, { hasReviews: false });
        expect(
            screen.queryByRole('link', { name: /beoordelingen/ }),
        ).toBeNull();
    });

    it('says nothing about allergens when none are known', () => {
        show(sampleDish('a'));
        expect(pageText()).not.toMatch(/allergenen/i);
    });

    it('asks for an address when a sold out dish may be watched', async () => {
        show(sampleDish('a', { availability: DishAvailability.SoldOut }), {
            hasStockAlert: true,
        });
        expect(
            await screen.findByRole('button', { name: 'Mail mij' }),
        ).toBeDefined();
    });
});

describe('the rules of the opening', () => {
    it.each([
        [{ onePerOrder: true, stock: null }, 1],
        [{ onePerOrder: false, stock: 4 }, 4],
        [{ onePerOrder: false, stock: null }, 99],
        [{ onePerOrder: false, stock: 500 }, 99],
    ])('takes at most what %o allows', (dish, most) => {
        expect(mostPieces(dish)).toBe(most);
    });

    it('gives long words more room', () => {
        const words = { description: '', name: 'Kapsalon', text: '' };
        expect(isLongOpening(words)).toBe(false);
        expect(isLongOpening({ ...words, text: 'a'.repeat(261) })).toBe(true);
        expect(isLongOpening({ ...words, name: 'a'.repeat(45) })).toBe(true);
    });
});
