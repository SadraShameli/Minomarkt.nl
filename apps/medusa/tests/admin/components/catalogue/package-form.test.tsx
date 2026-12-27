import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import type { PackagePrice } from '@minomarkt/shared/shapes/catalogue';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    PackageForm,
    valuesOf,
} from '~/admin/components/catalogue/package-form';
import type { PackageForStaff } from '~/workflows/catalogue/read/read-packages';
import { PRODUCT_STATUS } from '~/workflows/catalogue/schemas';

const { warning } = vi.hoisted(() => ({ warning: vi.fn() }));

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));
vi.mock(import('@medusajs/ui'), async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        toast: Object.assign(original.toast, { warning }),
    };
});

const PRICE = '/admin/shop/packages/price';
const ONE = '/admin/shop/packages/pack_1';

const dish = {
    address: 'soep',
    id: 'prod_1',
    isHidden: false,
    name: 'Verzonnen soep',
    photoAddress: null,
    position: 0,
    status: PRODUCT_STATUS.Draft,
};

function invent(
    price: PackagePrice,
    items: PackageForStaff['package']['items'] = [
        { amount: 2, position: 0, product_id: 'prod_1' },
    ],
): PackageForStaff {
    return {
        id: 'pack_1',
        package: {
            description: null,
            details: null,
            handle: 'verzonnen-pakket',
            items,
            photos: [],
            shape: 1,
            status: PRODUCT_STATUS.Draft,
            subject: 'package',
            subtitle: null,
            title: 'Verzonnen pakket',
        },
        price,
        version: 'version_1',
    };
}

function show(refusal?: Response) {
    return showWithShop(
        <PackageForm
            stored={invent({ percentHundredths: 1000, rule: 'percent' })}
        />,
        (address: string) => {
            switch (address) {
                case PRICE: {
                    return {
                        dishesCents: 2000,
                        priceCents: 2000,
                        savingCents: 0,
                    };
                }
                case ONE: {
                    return refusal ?? { fields: [], productId: 'pack_1' };
                }
                case '/admin/shop/dishes': {
                    return { dishes: [dish] };
                }
                default: {
                    return {};
                }
            }
        },
    );
}

function field(name: string): HTMLElement {
    return screen.getByLabelText(`catalogue:fields.${name}.label`);
}

function amounts(): string[] {
    return screen
        .getAllByRole('definition')
        .map(({ textContent }) => textContent.replaceAll(/\s/g, ' '));
}

beforeEach(() => {
    warning.mockReset();
});

describe('the price in the package form', () => {
    it('follows the rule at once and asks the shop only for the dishes', async () => {
        const asked = show();
        await waitFor(() =>
            expect(amounts()).toEqual(['€20,00', '€2,00', '€18,00']),
        );
        fireEvent.change(field('price.percentHundredths'), {
            target: { value: '25' },
        });
        expect(amounts()).toEqual(['€20,00', '€5,00', '€15,00']);
        expect(asked.filter(({ address }) => address === PRICE)).toEqual([
            {
                address: PRICE,
                body: {
                    items: [{ amount: 2, product_id: 'prod_1' }],
                    price: { rule: 'sum' },
                },
                method: 'POST',
            },
        ]);
    });

    it('asks again after another amount of a dish', async () => {
        const asked = show();
        await screen.findAllByRole('definition');
        fireEvent.change(screen.getByLabelText('packages.amount'), {
            target: { value: '3' },
        });
        expect(screen.getByText('packages.price.wait')).toBeDefined();
        await waitFor(() =>
            expect(
                asked.findLast(({ address }) => address === PRICE)?.body,
            ).toMatchObject({ items: [{ amount: 3 }] }),
        );
    });

    it('asks once for quick changes and drops a late older answer', async () => {
        const late: ((answer: Response) => void)[] = [];
        const asked = show();
        await screen.findAllByRole('definition');
        const usual = globalThis.fetch;
        vi.stubGlobal('fetch', (address: string, request: RequestInit) => {
            const answer = usual(address, request);
            return address === PRICE
                ? new Promise<Response>((resolve) => {
                      late.push(resolve);
                  })
                : answer;
        });
        const amount = screen.getByLabelText('packages.amount');
        const priced = (dishesCents: number) =>
            Response.json({ dishesCents, priceCents: null, savingCents: 0 });
        for (const value of ['3', '4', '5']) {
            fireEvent.change(amount, { target: { value } });
        }
        await waitFor(() => expect(late).toHaveLength(1));
        fireEvent.change(amount, { target: { value: '6' } });
        await waitFor(() => expect(late).toHaveLength(2));
        await act(async () => late[1]?.(priced(6000)));
        await act(async () => late[0]?.(priced(5000)));
        await waitFor(() => expect(amounts()[0]).toBe('€60,00'));
        expect(
            asked
                .filter(({ address }) => address === PRICE)
                .map(({ body }) => body),
        ).toMatchObject([
            { items: [{ amount: 2 }] },
            { items: [{ amount: 5 }] },
            { items: [{ amount: 6 }] },
        ]);
    });
});

describe('saving a package', () => {
    it('sends only the change with its version, and keeps what was typed', async () => {
        const asked = show(
            Response.json(
                {
                    code: 'dish_off',
                    values: { dish: { id: 'prod_1', name: dish.name } },
                },
                { status: 400 },
            ),
        );
        expect(await screen.findByText('packages.dishOff')).toBeDefined();
        fireEvent.change(field('title'), { target: { value: 'Groot pakket' } });
        fireEvent.click(screen.getByRole('button', { name: 'form.save' }));
        await waitFor(() => expect(warning).toHaveBeenCalledTimes(1));
        expect(field('title')).toHaveProperty('value', 'Groot pakket');
        expect(asked.find(({ address }) => address === ONE)?.body).toEqual({
            change: { title: 'Groot pakket' },
            version: 'version_1',
        });
    });
});

describe('valuesOf', () => {
    it('joins a dish that is in the package twice', () => {
        const { items } = valuesOf(
            invent({ rule: 'sum' }, [
                { amount: 2, position: 0, product_id: 'prod_1' },
                { amount: 1, position: 1, product_id: 'prod_2' },
                { amount: 1, position: 2, product_id: 'prod_1' },
            ]),
        );
        expect(items).toEqual([
            { amount: 3, product_id: 'prod_1' },
            { amount: 1, product_id: 'prod_2' },
        ]);
    });
});
