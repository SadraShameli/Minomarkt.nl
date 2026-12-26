import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SettingGroupPage from '../../../../../src/admin/routes/settings/winkel/[group]/page.tsx';

const { ask, useStaff } = vi.hoisted(() => ({
    ask: vi.fn(),
    useStaff: vi.fn(),
}));

vi.mock('../../../../../src/admin/components/access/ask-shop.ts', () => ({
    askShop: ask,
}));
vi.mock('../../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff,
}));
vi.mock('../../../../../src/admin/components/settings/groups/index.ts', () => ({
    GROUP_PAGES: { pickup: () => 'the form' },
}));

function open(group: string) {
    render(
        <MemoryRouter initialEntries={[`/settings/winkel/${group}`]}>
            <Routes>
                <Route
                    element={<SettingGroupPage />}
                    path="/settings/winkel/:group"
                />
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    ask.mockResolvedValue({ isDone: false, problem: null });
});

describe('the page of one group', () => {
    it('opens for the owner', () => {
        useStaff.mockReturnValue({ isOwner: true, isPending: false });
        open('pickup');
        expect(screen.getByText('the form')).toBeTruthy();
    });

    it('is refused for staff, by the server too', () => {
        useStaff.mockReturnValue({ isOwner: false, isPending: false });
        open('pickup');
        expect(screen.getByText('page.ownerOnly')).toBeTruthy();
        expect(ask).toHaveBeenCalledExactlyOnceWith(
            '/admin/shop/settings/pickup',
        );
    });

    it('says that another address does not exist', () => {
        useStaff.mockReturnValue({ isOwner: true, isPending: false });
        open('something');
        expect(screen.getByText('page.unknown')).toBeTruthy();
    });
});
