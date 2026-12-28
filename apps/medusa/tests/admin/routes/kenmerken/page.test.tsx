import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TermsPage from '~/admin/routes/kenmerken/page';

const { prompt, success, warning } = vi.hoisted(() => ({
    prompt: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
}));

vi.mock(import('@medusajs/ui'), async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        toast: Object.assign(original.toast, { success, warning }),
        usePrompt: () => prompt,
    };
});

const ROW = /terms\.usedBy/;

const TERMS = ['Gluten', 'Melk', 'Soja'].map((name, position) => ({
    address: name.toLowerCase(),
    choiceCount: 0,
    description: null,
    dishCount: position,
    id: `term_${position + 1}`,
    kind: 'allergen',
    name,
    position,
}));

function answerWith(refused?: Response) {
    return (address: string, { method }: RequestInit): unknown => {
        if (address === '/admin/shop/terms' && method === 'GET') {
            return { terms: TERMS };
        }
        if (method !== 'GET') {
            return refused ?? {};
        }
        const found = TERMS.find(({ id }) => address.endsWith(id));
        if (!found) {
            throw new Error(`${address} is not known here`);
        }
        const { choiceCount, dishCount, ...term } = found;
        return {
            ...term,
            choices: [],
            dishes: dishCount > 0 ? [{ id: 'prod_1', name: 'Soep' }] : [],
            state: `state-${choiceCount}-${term.id}`,
        };
    };
}

function writesOf(asked: ReturnType<typeof showWithShop>) {
    return asked.filter(({ method }) => method !== 'GET');
}

async function openFirst(): Promise<HTMLElement> {
    const [first] = await screen.findAllByRole('button', { name: ROW });
    if (!first) {
        throw new Error('No term was shown');
    }
    fireEvent.click(first);
    await screen.findByLabelText('catalogue:fields.name.label');
    return screen.getByRole('dialog');
}

beforeEach(() => {
    prompt.mockReset().mockResolvedValue(true);
    success.mockReset();
    warning.mockReset();
});

describe('the page Kenmerken', () => {
    it('is only for the owner', async () => {
        showWithShop(<TermsPage />, answerWith(), 'staff');
        expect(await screen.findByText('terms.ownerOnly')).toBeTruthy();
    });

    it('saves a changed name with the state that was read', async () => {
        const asked = showWithShop(<TermsPage />, answerWith());
        const drawer = await openFirst();
        fireEvent.change(
            within(drawer).getByLabelText('catalogue:fields.name.label'),
            { target: { value: 'Tarwe' } },
        );
        fireEvent.click(
            within(drawer).getByRole('button', { name: 'form.save' }),
        );
        await waitFor(() => expect(success).toHaveBeenCalled());
        expect(writesOf(asked)).toEqual([
            {
                address: '/admin/shop/terms/term_1',
                body: {
                    state: 'state-0-term_1',
                    term: {
                        address: 'gluten',
                        description: null,
                        name: 'Tarwe',
                    },
                },
                method: 'POST',
            },
        ]);
    });

    it('makes a term of the chosen kind', async () => {
        const asked = showWithShop(<TermsPage />, answerWith());
        fireEvent.click(
            await screen.findByRole('button', { name: 'terms.add' }),
        );
        const drawer = await screen.findByRole('dialog');
        for (const [field, value] of [
            ['name', 'Noten'],
            ['address', 'noten'],
        ] as const) {
            fireEvent.change(
                within(drawer).getByLabelText(
                    `catalogue:fields.${field}.label`,
                ),
                { target: { value } },
            );
        }
        fireEvent.click(
            within(drawer).getByRole('button', { name: 'form.save' }),
        );
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(writesOf(asked)).toMatchObject([
            {
                address: '/admin/shop/terms',
                body: { address: 'noten', kind: 'allergen', name: 'Noten' },
            },
        ]);
    });

    it('saves the whole order in one request', async () => {
        const asked = showWithShop(<TermsPage />, answerWith());
        const [, secondDown] = await screen.findAllByRole('button', {
            name: 'order.down',
        });
        if (!secondDown) {
            throw new Error('No second term was shown');
        }
        fireEvent.click(secondDown);
        fireEvent.click(screen.getByRole('button', { name: 'form.save' }));
        await waitFor(() => expect(success).toHaveBeenCalled());
        expect(writesOf(asked)).toEqual([
            {
                address: '/admin/shop/catalogue-order',
                body: {
                    ids: ['term_1', 'term_3', 'term_2'],
                    subject: 'allergen',
                },
                method: 'POST',
            },
        ]);
    });

    it('keeps a moved order while another kind is open', async () => {
        const asked = showWithShop(<TermsPage />, answerWith());
        const [firstDown] = await screen.findAllByRole('button', {
            name: 'order.down',
        });
        if (!firstDown) {
            throw new Error('No term was shown');
        }
        fireEvent.click(firstDown);
        for (const kind of ['ingredient', 'allergen']) {
            fireEvent.mouseDown(
                screen.getByRole('tab', { name: `terms.kinds.${kind}` }),
            );
        }
        fireEvent.click(screen.getByRole('button', { name: 'form.save' }));
        await waitFor(() => expect(success).toHaveBeenCalled());
        expect(writesOf(asked)).toMatchObject([
            { body: { ids: ['term_2', 'term_1', 'term_3'] } },
        ]);
    });

    it('deletes only after a yes', async () => {
        const asked = showWithShop(<TermsPage />, answerWith());
        const drawer = await openFirst();
        const remove = within(drawer).getByRole('button', {
            name: 'terms.remove.action',
        });
        prompt.mockResolvedValueOnce(false);
        fireEvent.click(remove);
        await waitFor(() => expect(prompt).toHaveBeenCalledOnce());
        expect(writesOf(asked)).toEqual([]);
        fireEvent.click(remove);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(writesOf(asked)).toMatchObject([
            { address: '/admin/shop/terms/term_1', method: 'DELETE' },
        ]);
    });

    it('keeps the term and says why when it is still used', async () => {
        const stillUsed = Response.json(
            {
                code: 'still_used',
                values: { by: [{ id: 'prod_1', name: 'Soep' }] },
            },
            { status: 409 },
        );
        showWithShop(<TermsPage />, answerWith(stillUsed));
        const drawer = await openFirst();
        fireEvent.click(
            within(drawer).getByRole('button', {
                name: 'terms.remove.action',
            }),
        );
        await waitFor(() => expect(warning).toHaveBeenCalled());
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('finds a term by its name', async () => {
        showWithShop(<TermsPage />, answerWith());
        fireEvent.change(await screen.findByLabelText('terms.search'), {
            target: { value: 'mel' },
        });
        expect(screen.getAllByRole('button', { name: ROW })).toHaveLength(1);
        expect(screen.getByText('Melk')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'order.up' })).toBeNull();
    });
});
