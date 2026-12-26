import type { AdminProduct } from '@medusajs/framework/types';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ComponentType } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import DishExtras from '../../../src/admin/widgets/dish-extras.tsx';
import DishGoogle from '../../../src/admin/widgets/dish-google.tsx';
import DishPhotos from '../../../src/admin/widgets/dish-photos.tsx';
import DishTerms from '../../../src/admin/widgets/dish-terms.tsx';
import DishTexts from '../../../src/admin/widgets/dish-texts.tsx';
import DishVersions from '../../../src/admin/widgets/dish-versions.tsx';
import { showWithShop } from '../components/coupons/show.tsx';

interface ComboboxDouble {
    readonly onChange: (value: unknown) => void;
    readonly options: readonly { label: string; value: string }[];
}

const boxes = vi.hoisted(() => ({ shown: [] as unknown[] }));

vi.mock('@medusajs/dashboard/components', () => ({
    Combobox: (props: unknown) => {
        boxes.shown.push(props);
        return null;
    },
}));

const DETAILS = {
    allergens_checked_at: '2027-01-04T09:00:00.000Z',
    allergens_checked_by: 'staff_1',
    deposit_cents: 0,
    extras: ['prod_2', 'prod_3'],
    hidden: false,
    low_stock_at: null,
    mail_note: null,
    one_per_order: false,
    order_until: null,
    packaged: null,
    position: 0,
    preorder_day: null,
    publish_at: null,
    related_address: null,
    related_button: null,
    related_new_tab: false,
    related_text: null,
    related_title: null,
    search_description: null,
    search_title: 'Verzonnen soep',
    unit: 'piece',
    usage_text: null,
};

const DISH = {
    checkedBy: { id: 'staff_1', name: 'Verzonnen Eigenaar' },
    choices: { groups: [], state: 'state' },
    dish: {
        allow_backorder: false,
        category_ids: [],
        choice_groups: [],
        choices: [],
        description: null,
        details: DETAILS,
        handle: 'soep',
        photos: ['soep', 'kom'].map((name, index) => ({
            address: `/api/media/file/${name}.jpg`,
            alternativeText: `Verzonnen ${name}`,
            photo_id: String(index + 1),
        })),
        price_cents: 550,
        product_number: null,
        shape: 1,
        status: 'published',
        subject: 'dish',
        subtitle: null,
        tag_ids: [],
        term_ids: ['melk'],
        title: 'Soep',
        vat_class: 'low',
        weight: null,
    },
    googleId: '17',
    id: 'prod_1',
    isAvailable: true,
    offUntil: null,
    stock: { free: null, held: 0, number: null },
    version: 'version_1',
};

const TERMS = [
    { id: 'melk', kind: TermKind.Allergen },
    { id: 'gluten', kind: TermKind.Allergen },
    { id: 'tomaat', kind: TermKind.Ingredient },
].map((term) => ({
    ...term,
    address: term.id,
    choiceCount: 0,
    description: null,
    dishCount: 0,
    drawing: null,
    name: term.id,
    position: 0,
}));

const PRODUCT = { handle: 'soep', id: 'prod_1' } as AdminProduct;

function answer(address: string): unknown {
    if (address.startsWith('/admin/shop/terms')) {
        return { terms: TERMS };
    }
    if (address === '/admin/shop/dishes') {
        return { dishes: [] };
    }
    if (address.startsWith('/admin/shop/versions')) {
        return { versions: [] };
    }
    return address.startsWith('/admin/shop/dishes/') ? DISH : {};
}

function show(
    Widget: ComponentType<{ data: AdminProduct }>,
    data = PRODUCT,
    role: 'owner' | 'staff' = 'owner',
) {
    return showWithShop(<Widget data={data} />, answer, role);
}

function boxWith(value: string): ComboboxDouble | undefined {
    return (boxes.shown as ComboboxDouble[]).findLast(({ options }) =>
        options.some((option) => option.value === value),
    );
}

async function savedBy(asked: ReturnType<typeof show>): Promise<unknown> {
    fireEvent.click(await screen.findByRole('button', { name: 'form.save' }));
    await waitFor(() =>
        expect(asked.some(({ method }) => method === 'POST')).toBe(true),
    );
    return asked.find(({ method }) => method === 'POST')?.body;
}

beforeEach(() => {
    boxes.shown = [];
});

describe('the widgets at a dish', () => {
    const all = [
        DishExtras,
        DishGoogle,
        DishPhotos,
        DishTerms,
        DishTexts,
        DishVersions,
    ];

    it.each(all)('stay away at a package', (Widget) => {
        const asked = show(Widget, {
            ...PRODUCT,
            type: { value: 'pakket' },
        } as AdminProduct);
        expect(screen.queryByRole('heading')).toBeNull();
        expect(asked).toEqual([]);
    });

    it.each(all)('are only for the owner', async (Widget) => {
        const asked = show(Widget, PRODUCT, 'staff');
        await act(() => new Promise((done) => setTimeout(done, 20)));
        expect(screen.queryByRole('heading')).toBeNull();
        expect(asked).toEqual([]);
    });
});

describe('the photos of a dish', () => {
    it('show the text from Payload and save another order', async () => {
        const asked = show(DishPhotos);
        expect(await screen.findByText('Verzonnen soep')).toBeDefined();
        const [, second] = screen.getAllByRole('button', { name: 'order.up' });
        fireEvent.click(second as HTMLElement);
        expect(await savedBy(asked)).toMatchObject({
            change: { photos: [{ photo_id: '2' }, { photo_id: '1' }] },
            version: 'version_1',
        });
    });
});

describe('the terms of a dish', () => {
    it('say who checked the allergens', async () => {
        show(DishTerms);
        expect(await screen.findByText('dishParts.checkedBy')).toBeDefined();
    });

    it('keep the other kinds when one kind changes', async () => {
        const asked = show(DishTerms);
        await waitFor(() => expect(boxWith('tomaat')).toBeDefined());
        boxWith('tomaat')?.onChange(['tomaat']);
        expect(await savedBy(asked)).toEqual({
            change: { term_ids: ['melk', 'tomaat'] },
            version: 'version_1',
        });
    });

    it('take back the check of the allergens', async () => {
        const asked = show(DishTerms);
        fireEvent.click(await screen.findByRole('switch'));
        expect(await savedBy(asked)).toMatchObject({
            change: { allergens_checked: false },
        });
    });
});

describe('the extras of a dish', () => {
    it('save another order', async () => {
        const asked = show(DishExtras);
        const buttons = await screen.findAllByRole('button', {
            name: 'order.down',
        });
        fireEvent.click(buttons[0] as HTMLElement);
        expect(await savedBy(asked)).toEqual({
            change: { details: { extras: ['prod_3', 'prod_2'] } },
            version: 'version_1',
        });
    });
});

describe('the texts of a dish', () => {
    it('send only the text that changed', async () => {
        const asked = show(DishTexts);
        fireEvent.change(
            await screen.findByLabelText(
                'catalogue:fields.details.mail_note.label',
            ),
            { target: { value: 'Verwarm de soep rustig.' } },
        );
        expect(await savedBy(asked)).toEqual({
            change: { details: { mail_note: 'Verwarm de soep rustig.' } },
            version: 'version_1',
        });
    });
});

describe('the button under the related dishes', () => {
    it('saves its link and the new tab', async () => {
        const asked = show(DishTexts);
        const address = await screen.findByLabelText(
            'catalogue:fields.details.related_address.label',
        );
        fireEvent.change(address, {
            target: { value: '/product-category/dranken/' },
        });
        fireEvent.click(screen.getByRole('switch'));
        expect(await savedBy(asked)).toEqual({
            change: {
                details: {
                    related_address: '/product-category/dranken/',
                    related_new_tab: true,
                },
            },
            version: 'version_1',
        });
    });
});

describe('what Google shows of a dish', () => {
    it('counts the length and says when it is too long', async () => {
        show(DishGoogle);
        const title = await screen.findByLabelText(
            'catalogue:fields.details.search_title.label',
        );
        expect(screen.getAllByText('form.length')).toHaveLength(2);
        fireEvent.change(title, { target: { value: 'a'.repeat(61) } });
        expect(await screen.findByText('form.tooLong')).toBeDefined();
        expect(screen.getByText('dishParts.google.number')).toBeDefined();
    });
});
