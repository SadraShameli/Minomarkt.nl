import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { readBody } from '@minomarkt/medusa/tests/admin/pretend-shop';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { typedForms } from '~/admin/components/access/typed-forms';
import {
    CATALOGUE_KEY,
    fieldKeyOf,
    useCatalogueSave,
    wrongFieldsOf,
} from '~/admin/components/catalogue/catalogue-client';
import { FormSection } from '~/admin/components/catalogue/form-section';
import { ChoiceField, NumberField, TextField } from '~/admin/components/fields';

const { success, warning } = vi.hoisted(() => ({
    success: vi.fn(),
    warning: vi.fn(),
}));

vi.mock(import('@medusajs/ui'), async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        toast: Object.assign(original.toast, { success, warning }),
    };
});

const Sent = z.object({ change: z.record(z.string(), z.unknown()) });
const VALUES = { packaged: null, price_cents: 950, title: 'Soep' };

function DishForm() {
    const { isSaving, save } = useCatalogueSave();
    return (
        <FormSection
            isSaving={isSaving}
            onSave={(_, change) =>
                save({
                    address: '/admin/shop/dishes/prod_1',
                    body: { change },
                    title: 'Opslaan',
                })
            }
            title="Gerecht"
            values={VALUES}
        >
            <TextField name="title" />
            <NumberField isPrice name="price_cents" />
            <ChoiceField
                choices={[
                    { label: 'Ja', value: true },
                    { label: 'Volgens de categorie', value: null },
                ]}
                name="packaged"
            />
        </FormSection>
    );
}

function field(name: string): HTMLInputElement {
    return screen.getByLabelText<HTMLInputElement>(
        `catalogue:fields.${name}.label`,
    );
}

function type(name: string, value: string): void {
    fireEvent.change(field(name), { target: { value } });
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

beforeEach(() => {
    success.mockClear();
    warning.mockClear();
});

describe('a form of the catalogue', () => {
    it('shows its buttons only after a change, and puts it back', () => {
        showWithShop(<DishForm />, () => ({}));
        expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull();
        type('title', 'Pizza');
        press('form.reset');
        expect(field('title').value).toBe('Soep');
        expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull();
    });

    it('asks before it is left only while it is changed', () => {
        showWithShop(<DishForm />, () => ({}));
        expect(typedForms.isAny()).toBe(false);
        type('title', 'Pizza');
        expect(typedForms.isAny()).toBe(true);
        press('form.reset');
        expect(typedForms.isAny()).toBe(false);
    });

    it('lets go after a save, before it leads on', async () => {
        const wasHeld = vi.fn();
        showWithShop(
            <FormSection
                isSaving={false}
                onSave={async () => ({ answer: 'prod_2', isSaved: true })}
                onSaved={(answer) => {
                    wasHeld(answer, typedForms.isAny());
                }}
                title="Pakket"
                values={{ title: '' }}
            >
                <TextField name="title" />
            </FormSection>,
            () => ({}),
        );
        type('title', 'Feest');
        press('form.save');
        await waitFor(() =>
            expect(wasHeld).toHaveBeenCalledExactlyOnceWith('prod_2', false),
        );
    });

    it('makes a whole number of a typed amount', async () => {
        const sent = vi.fn();
        showWithShop(
            <FormSection
                isSaving={false}
                onSave={async (typed) => {
                    sent(typed);
                    return { answer: null, isSaved: true };
                }}
                title="Voorraad"
                values={{ number: 1 }}
            >
                <NumberField name="number" />
            </FormSection>,
            () => ({}),
        );
        type('number', '2.6');
        press('form.save');
        await waitFor(() => expect(sent).toHaveBeenCalledWith({ number: 3 }));
    });

    it('sends cents for a typed price', async () => {
        const asked = showWithShop(<DishForm />, () => ({}));
        expect(field('price_cents').value).toBe('9.5');
        type('price_cents', '10.25');
        press('form.save');
        await waitFor(() => expect(success).toHaveBeenCalled());
        expect(JSON.stringify(asked)).toContain('1025');
    });

    it('keeps what was typed and marks the field after a refusal', async () => {
        showWithShop(<DishForm />, () =>
            Response.json(
                {
                    code: 'details_missing',
                    values: {
                        fields: [{ fault: 'invalid', field: 'change.title' }],
                    },
                },
                { status: 400 },
            ),
        );
        type('title', 'Dubbele naam');
        press('form.save');
        await waitFor(() =>
            expect(field('title').getAttribute('aria-invalid')).toBe('true'),
        );
        expect(field('title').value).toBe('Dubbele naam');
        expect(field('price_cents').getAttribute('aria-invalid')).toBe('false');
        expect(warning).toHaveBeenCalledTimes(1);
    });

    it('saves again after a refusal about something without a field', async () => {
        const refusal = {
            code: 'details_missing',
            values: {
                fields: [{ fault: 'invalid', field: 'choices.preselected' }],
            },
        };
        const answer = vi
            .fn()
            .mockReturnValue({})
            .mockReturnValueOnce(Response.json(refusal, { status: 400 }));
        showWithShop(<DishForm />, answer);
        type('title', 'Pizza');
        press('form.save');
        await waitFor(() => expect(warning).toHaveBeenCalled());
        await waitFor(() => {
            press('form.save');
            expect(answer.mock.calls.length).toBeGreaterThan(1);
        });
    });
});

describe('fieldKeyOf', () => {
    it.each([
        ['title', 'fields.title'],
        ['choices.12.label', 'fields.choices.each.label'],
        ['choices.preselected', 'fields.choices.preselected'],
    ])('finds the text of %s', (name, key) => {
        expect(fieldKeyOf(name)).toBe(key);
    });
});

describe('a form while the shop goes on', () => {
    const answer = { number: 5, title: 'Soep' };

    function StockForm() {
        const queryClient = useQueryClient();
        const { data } = useQuery({
            queryFn: async () => ({ ...answer }),
            queryKey: [...CATALOGUE_KEY, 'stock'],
        });
        const { isSaving, save } = useCatalogueSave();
        return data ? (
            <>
                <FormSection
                    isSaving={isSaving}
                    onSave={(_, change) =>
                        save({
                            address: '/admin/shop/dishes/prod_1/stock',
                            body: { change },
                            title: 'Opslaan',
                        })
                    }
                    title="Voorraad"
                    values={data}
                >
                    <TextField name="title" />
                    <NumberField name="number" />
                </FormSection>
                <button
                    onClick={() =>
                        void queryClient.invalidateQueries({
                            queryKey: CATALOGUE_KEY,
                        })
                    }
                    type="button"
                >
                    again
                </button>
            </>
        ) : null;
    }

    const changesOf = (asked: ReturnType<typeof showWithShop>) =>
        asked.map(({ body }) => body);

    beforeEach(() => {
        Object.assign(answer, { number: 5, title: 'Soep' });
    });

    it('starts from the answer of the server after a save', async () => {
        const asked = showWithShop(<StockForm />, (_, request) => {
            const { change } = Sent.parse(readBody(request));
            Object.assign(answer, { number: 3 }, change);
            return {};
        });
        await screen.findByText('Voorraad');
        type('title', 'Pizza');
        press('form.save');
        await waitFor(() => expect(field('number').value).toBe('3'));
        expect(field('title').value).toBe('Pizza');
        expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull();
        type('title', 'Taart');
        press('form.save');
        await waitFor(() => expect(asked).toHaveLength(2));
        expect(changesOf(asked)).toEqual([
            { change: { title: 'Pizza' } },
            { change: { title: 'Taart' } },
        ]);
    });

    it('puts all back after fresh values came', async () => {
        showWithShop(<StockForm />, () => ({}));
        await screen.findByText('Voorraad');
        type('title', 'Weg ermee');
        Object.assign(answer, { number: 2 });
        press('again');
        await waitFor(() => expect(field('number').value).toBe('2'));
        press('form.reset');
        expect(field('title').value).toBe('Soep');
        expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull();
    });

    it('shows what the server made of the typed text', async () => {
        showWithShop(<StockForm />, () => {
            Object.assign(answer, { title: 'Pizza' });
            return {};
        });
        await screen.findByText('Voorraad');
        type('title', 'Pizza ');
        press('form.save');
        await waitFor(() => expect(field('title').value).toBe('Pizza'));
        expect(screen.queryByRole('button', { name: 'form.save' })).toBeNull();
    });

    it('keeps typed text and its save bar when fresh values come', async () => {
        const asked = showWithShop(<StockForm />, () => ({}));
        await screen.findByText('Voorraad');
        type('title', 'Halverwege');
        Object.assign(answer, { number: 2 });
        press('again');
        await waitFor(() => expect(field('number').value).toBe('2'));
        expect(field('title').value).toBe('Halverwege');
        press('form.save');
        await waitFor(() => expect(asked).toHaveLength(1));
        expect(changesOf(asked)).toEqual([{ change: { title: 'Halverwege' } }]);
    });
});

describe('a field that stands in a form more than once', () => {
    it('takes its words from one name and its own hint', () => {
        showWithShop(
            <FormSection
                isSaving={false}
                onSave={() => Promise.resolve({ isSaved: false, wrong: [] })}
                title="Keuzes"
                values={{ own: { one: { stock: 3 } } }}
            >
                <NumberField
                    hint="Twee vastgehouden"
                    name="own.one.stock"
                    textName="dish_choice.stock"
                />
            </FormSection>,
            () => ({}),
        );
        expect(field('dish_choice.stock').value).toBe('3');
        expect(screen.getByText('Twee vastgehouden')).toBeTruthy();
    });
});

describe('a refusal about a field of another form', () => {
    it('does not stop the next time that is saved', async () => {
        const asked = showWithShop(<DishForm />, () =>
            Response.json(
                {
                    code: 'details_missing',
                    values: {
                        fields: [
                            { fault: 'required', field: 'change.vat_class' },
                        ],
                    },
                },
                { status: 400 },
            ),
        );
        type('title', 'Pizza');
        press('form.save');
        await waitFor(() => expect(asked).toHaveLength(1));
        await waitFor(() =>
            expect(
                screen.getByRole<HTMLButtonElement>('button', {
                    name: 'form.save',
                }).disabled,
            ).toBe(false),
        );
        press('form.save');
        await waitFor(() => expect(asked).toHaveLength(2));
    });
});

describe('wrongFieldsOf', () => {
    it('names the fields as the form does', () => {
        expect(
            wrongFieldsOf({
                code: 'details_missing',
                values: {
                    fields: [
                        { fault: 'required', field: 'vat_class' },
                        { fault: 'invalid', field: 'change.details.unit' },
                        { fault: 'required', field: 'group.choices.0.label' },
                        { fault: 'invalid', field: 'term.address' },
                        { fault: 'required', field: 'group.title' },
                    ],
                },
            }),
        ).toEqual([
            { isEmpty: true, name: 'vat_class' },
            { isEmpty: false, name: 'details.unit' },
            { isEmpty: true, name: 'choices.0.label' },
            { isEmpty: false, name: 'address' },
            { isEmpty: true, name: 'title' },
        ]);
        expect(wrongFieldsOf({ code: 'busy', values: {} })).toEqual([]);
        expect(wrongFieldsOf(null)).toEqual([]);
    });
});
