import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DishChoicesForm } from '~/admin/components/catalogue/dish-choices-form';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';

import { group } from './invent-group';
import { CHOICES } from './sample-choices';

interface ComboboxDouble {
    readonly onChange: (value: string) => void;
    readonly options: readonly { label: string; value: string }[];
}

const combobox = vi.hoisted(() => {
    const shown: { props: unknown } = { props: null };
    return shown;
});

vi.mock('@medusajs/dashboard/components', () => ({
    Combobox: (props: unknown) => {
        combobox.props = props;
        return null;
    },
}));

const DISH = { choices: CHOICES, id: 'prod_1' } as DishForStaff;
const SAVE = '/admin/shop/dishes/prod_1/choices';
const EXTRA = {
    ...group,
    choices: group.choices
        .slice(0, 1)
        .map((choice) => ({ ...choice, id: 'cheese' })),
    id: 'extra',
};
const LISTED = { dishCount: 1, labels: [], position: 0, title: 'Saus' };

function show(saved: () => unknown = () => ({ choiceIds: [], groupIds: [] })) {
    return showWithShop(<DishChoicesForm dish={DISH} />, (address) => {
        switch (address) {
            case '/admin/shop/choice-groups': {
                return {
                    groups: [
                        {
                            ...LISTED,
                            id: 'sauce',
                            staffName: 'Saus bij pizza',
                        },
                        {
                            ...LISTED,
                            id: 'extra',
                            staffName: EXTRA.staff_name,
                        },
                    ],
                };
            }
            case '/admin/shop/choice-groups/extra': {
                return EXTRA;
            }
            default: {
                return saved();
            }
        }
    });
}

function shownBox(): ComboboxDouble {
    return combobox.props as ComboboxDouble;
}

function openAnswers(place = 0): void {
    const button = screen.getAllByText('dishChoices.answers')[place];
    if (button) {
        fireEvent.click(button);
    }
}

function fieldsOf(name: string): HTMLInputElement[] {
    return screen.getAllByLabelText<HTMLInputElement>(
        `catalogue:fields.dish_choice.${name}.label`,
    );
}

function type(name: string, place: number, value: string): void {
    const input = fieldsOf(name)[place];
    if (input) {
        fireEvent.change(input, { target: { value } });
    }
}

function save(): void {
    fireEvent.click(screen.getByRole('button', { name: 'form.save' }));
}

beforeEach(() => {
    combobox.props = null;
});

describe('the choices of a dish', () => {
    it('shows which answer starts as chosen, and which is sold out', () => {
        show();
        openAnswers();
        expect(screen.getAllByText('dishChoices.startsChosen')).toHaveLength(1);
        expect(screen.queryByText('dishChoices.soldOut')).toBeNull();
        type('stock', 1, '0');
        expect(screen.getAllByText('dishChoices.soldOut')).toHaveLength(1);
    });

    it('sends an own price and name, and no untouched stock', async () => {
        const asked = show();
        openAnswers();
        type('price_cents', 0, '1.50');
        type('label', 1, 'Groene pesto');
        save();

        await waitFor(() =>
            expect(asked.find(({ address }) => address === SAVE)).toEqual({
                address: SAVE,
                body: {
                    choices: [
                        {
                            available: null,
                            choice_id: 'tomato',
                            label: null,
                            price_cents: 150,
                        },
                        {
                            available: null,
                            choice_id: 'pesto',
                            label: 'Groene pesto',
                            price_cents: null,
                        },
                        {
                            available: null,
                            choice_id: 'small',
                            label: null,
                            price_cents: null,
                        },
                    ],
                    group_ids: ['sauce', 'size'],
                    state: 'state_1',
                },
                method: 'POST',
            }),
        );
    });

    it('keeps what was typed and marks the field after a refusal', async () => {
        show(() =>
            Response.json(
                {
                    code: 'details_missing',
                    values: {
                        fields: [
                            { fault: 'invalid', field: 'choices.1.stock' },
                        ],
                    },
                },
                { status: 400 },
            ),
        );
        openAnswers();
        type('stock', 1, '999999');
        save();

        await waitFor(() =>
            expect(fieldsOf('stock')[1]?.getAttribute('aria-invalid')).toBe(
                'true',
            ),
        );
        expect(fieldsOf('stock')[1]?.value).toBe('999999');
    });

    it('adds a group with its answers and offers it only once', async () => {
        const asked = show();
        await waitFor(() =>
            expect(shownBox().options).toEqual([
                { label: EXTRA.staff_name, value: 'extra' },
            ]),
        );
        await act(async () => shownBox().onChange('extra'));
        await waitFor(() => expect(shownBox().options).toEqual([]));

        openAnswers(2);
        expect(screen.getByText('Kaas')).toBeTruthy();
        expect(screen.getByText('dishChoices.startAfterSaving')).toBeTruthy();
        type('price_cents', 0, '2');
        save();

        await waitFor(() =>
            expect(
                asked.find(({ address }) => address === SAVE)?.body,
            ).toMatchObject({
                choices: expect.arrayContaining([
                    {
                        available: null,
                        choice_id: 'cheese',
                        label: null,
                        price_cents: 200,
                    },
                ]) as unknown,
                group_ids: ['sauce', 'size', 'extra'],
            }),
        );
    });
});
