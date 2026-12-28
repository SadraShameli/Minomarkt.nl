import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decodeSheet } from '~/admin/components/catalogue/dish-import';
import DishListActions from '~/admin/widgets/dish-list-actions';

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));

const row = {
    changes: [{ column: 'Prijs', from: '9,50', to: '10,00' }],
    dishId: 'prod_1',
    faults: [],
    name: 'Soep',
    notes: [],
    number: 2,
    result: 'changed',
};

const wrongRow = {
    ...row,
    changes: [],
    faults: [{ column: 'Btw-tarief', fault: 'unknown_name', value: '12%' }],
    number: 3,
    result: 'wrong',
};

const look = vi.fn();

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

async function show(role: 'owner' | 'staff' = 'owner') {
    const asked = showWithShop(
        <DishListActions />,
        (address: string) => {
            if (address.endsWith('/look')) {
                return look();
            }
            if (address.endsWith('/import')) {
                return { changed: 1, made: 0 };
            }
            return address === '/admin/shop/packages'
                ? { packages: [] }
                : {
                      dishes: ['Soep', 'Pizza'].map((name, position) => ({
                          address: name.toLowerCase(),
                          id: `prod_${name}`,
                          isHidden: false,
                          name,
                          photoAddress: null,
                          position,
                          status: 'draft',
                      })),
                      productId: 'prod_new',
                  };
        },
        role,
    );
    return asked;
}

async function choose(text: string): Promise<void> {
    press('import.title');
    fireEvent.change(screen.getByLabelText('import.file'), {
        target: { files: [new File([text], 'gerechten.csv')] },
    });
    await waitFor(() => expect(look).toHaveBeenCalled());
}

beforeEach(() => {
    look.mockReset();
});

describe('the actions above the list of dishes', () => {
    it('are only for the owner', async () => {
        await show('staff');
        await waitFor(() => expect(screen.queryByRole('button')).toBeNull());
        expect(screen.queryByRole('button', { name: 'export' })).toBeNull();
    });

    it('download all dishes', async () => {
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue();
        vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:invented');
        const asked = await show();
        fireEvent.click(await screen.findByRole('button', { name: 'export' }));
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: '/admin/shop/dishes/export',
                body: null,
                method: 'GET',
            }),
        );
    });

    it('make a dish and open it', async () => {
        const asked = await show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'newDish.title' }),
        );
        press('newDish.make');
        expect(screen.getByRole('alert').textContent).toBe('newDish.nameFirst');
        fireEvent.change(screen.getByLabelText('fields.title.label'), {
            target: { value: 'Verzonnen taart' },
        });
        press('newDish.make');
        await waitFor(() =>
            expect(screen.getByTestId('place').textContent).toBe(
                '/products/prod_new',
            ),
        );
        expect(asked).toContainEqual({
            address: '/admin/shop/dishes',
            body: { title: 'Verzonnen taart' },
            method: 'POST',
        });
    });

    it('save the order of all dishes', async () => {
        const asked = await show();
        fireEvent.click(
            await screen.findByRole('button', { name: 'listOrder.title' }),
        );
        const [, second] = await screen.findAllByRole('button', {
            name: 'order.up',
        });
        if (!second) {
            throw new Error('There is no second dish.');
        }
        fireEvent.click(second);
        press('form.save');
        await waitFor(() =>
            expect(asked).toContainEqual({
                address: '/admin/shop/catalogue-order',
                body: { ids: ['prod_Pizza', 'prod_Soep'], subject: 'dish' },
                method: 'POST',
            }),
        );
    });
});

describe('the import', () => {
    it('saves only after the look, with the key of that look', async () => {
        look.mockReturnValue({ key: 'look_1', rows: [row] });
        const asked = await show();
        await screen.findByRole('button', { name: 'import.title' });
        await choose('Id;Prijs');
        const agree = await screen.findByRole('button', {
            name: 'import.agree',
        });
        const imports = () =>
            asked.filter(({ address }) => address.endsWith('/import'));
        expect(imports()).toEqual([]);
        fireEvent.click(agree);
        await waitFor(() =>
            expect(imports()).toMatchObject([
                { body: { file: 'Id;Prijs', key: 'look_1' } },
            ]),
        );
    });

    it('cannot be saved with a wrong row, and shows it first', async () => {
        look.mockReturnValue({ key: null, rows: [row, wrongRow] });
        await show();
        await screen.findByRole('button', { name: 'import.title' });
        await choose('Id;Prijs');
        expect(await screen.findByText('import.repairFirst')).toBeDefined();
        expect(
            screen.queryByRole('button', { name: 'import.agree' }),
        ).toBeNull();
        const badges = screen.getAllByText(/^import\.results\./);
        expect(badges.map(({ textContent }) => textContent)).toEqual([
            'import.results.wrong',
            'import.results.changed',
        ]);
    });

    it('says that a file is too large', async () => {
        look.mockReturnValue(
            Response.json(
                {
                    code: 'details_missing',
                    values: {
                        fields: [
                            { fault: 'too_long', field: 'rows', maximum: 1000 },
                        ],
                    },
                },
                { status: 400 },
            ),
        );
        await show();
        await screen.findByRole('button', { name: 'import.title' });
        await choose('Id');
        expect(await screen.findByText('import.wrong.rows')).toBeDefined();
    });

    it('also reads a file that an old Excel saved', () => {
        const bytes = (values: number[]) => new Uint8Array(values).buffer;
        expect(decodeSheet(bytes([0x63, 0xe9]))).toBe('cé');
        expect(decodeSheet(bytes([0x63, 0xc3, 0xa9]))).toBe('cé');
    });
});
