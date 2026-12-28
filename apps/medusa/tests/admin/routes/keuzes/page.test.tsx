import { group } from '@minomarkt/medusa/tests/admin/components/catalogue/invent-group';
import { showWithShop } from '@minomarkt/medusa/tests/admin/components/coupons/show';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ChoiceGroupPage from '~/admin/routes/keuzes/[id]/page';
import ChoiceGroupsPage from '~/admin/routes/keuzes/page';

const { prompt, warning } = vi.hoisted(() => ({
    prompt: vi.fn(),
    warning: vi.fn(),
}));

vi.mock('@medusajs/dashboard/components', () => ({ Combobox: () => null }));

vi.mock(import('@medusajs/ui'), async (importOriginal) => {
    const original = await importOriginal();
    return {
        ...original,
        toast: Object.assign(original.toast, { warning }),
        usePrompt: () => prompt,
    };
});

const remove = vi.fn();

const listed = {
    dishCount: 1,
    id: group.id,
    labels: ['Kaas', 'Olijven'],
    position: 0,
    staffName: group.staff_name,
    title: group.title,
};

function answer(address: string, { method }: RequestInit): unknown {
    if (method === 'DELETE') {
        return remove(address);
    }
    return address.endsWith('/chgroup_1') ? group : { groups: [listed] };
}

function Start() {
    const navigate = useNavigate();
    return (
        <button onClick={() => void navigate('/keuzes')} type="button">
            start
        </button>
    );
}

function show(role: 'owner' | 'staff' = 'owner') {
    const asked = showWithShop(
        <Routes>
            <Route element={<Start />} path="/promotions" />
            <Route element={<ChoiceGroupsPage />} path="/keuzes" />
            <Route element={<ChoiceGroupPage />} path="/keuzes/:id" />
        </Routes>,
        answer,
        role,
    );
    fireEvent.click(screen.getByRole('button', { name: 'start' }));
    return asked;
}

async function openGroup(): Promise<void> {
    show();
    fireEvent.click(
        await screen.findByRole('link', { name: group.staff_name }),
    );
    await screen.findByRole('link', { name: 'Verzonnen pizza' });
}

function place(): string | null {
    return screen.getByTestId('place').textContent;
}

beforeEach(() => {
    prompt.mockReset().mockResolvedValue(true);
    remove.mockReset().mockReturnValue({ isRemoved: true });
    warning.mockReset();
});

describe('the page Keuzes', () => {
    it('lists the groups with their choices and number of dishes', async () => {
        show();
        expect(await screen.findByText('Kaas, Olijven')).toBeTruthy();
        expect(screen.getByRole('cell', { name: '1' })).toBeTruthy();
    });

    it('is only for the owner', async () => {
        show('staff');
        expect(await screen.findByText('page.ownerOnly')).toBeTruthy();
        expect(screen.queryByText('Kaas, Olijven')).toBeNull();
    });

    it('names the dishes of a group with a way to them', async () => {
        await openGroup();
        expect(
            screen
                .getByRole('link', { name: 'Verzonnen pizza' })
                .getAttribute('href'),
        ).toBe('/products/prod_1');
    });

    it('removes a group after a question', async () => {
        await openGroup();
        fireEvent.click(screen.getByRole('button', { name: 'groups.remove' }));
        await waitFor(() => expect(place()).toBe('/keuzes'));
        expect(remove).toHaveBeenCalledWith(
            '/admin/shop/choice-groups/chgroup_1',
        );
    });

    it('removes nothing without a yes', async () => {
        prompt.mockResolvedValue(false);
        await openGroup();
        fireEvent.click(screen.getByRole('button', { name: 'groups.remove' }));
        await waitFor(() => expect(prompt).toHaveBeenCalled());
        expect(remove).not.toHaveBeenCalled();
    });

    it('stays when dishes still use the group', async () => {
        remove.mockReturnValue(
            Response.json(
                { code: 'still_used', values: { by: group.dishes } },
                { status: 409 },
            ),
        );
        await openGroup();
        fireEvent.click(screen.getByRole('button', { name: 'groups.remove' }));
        await waitFor(() => expect(warning).toHaveBeenCalled());
        expect(place()).toBe('/keuzes/chgroup_1');
    });
});
