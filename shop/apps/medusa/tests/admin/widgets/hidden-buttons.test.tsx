import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import HiddenButtons from '../../../src/admin/widgets/hidden-buttons.tsx';

const { staff } = vi.hoisted(() => ({ staff: { isOwner: true } }));

vi.mock('../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));

const MENU = 'button[aria-haspopup="menu"]';

function hiddenAt(address: string): string {
    const { container } = render(
        <MemoryRouter initialEntries={[address]}>
            <HiddenButtons />
        </MemoryRouter>,
    );
    return container.querySelector('style')?.textContent ?? '';
}

beforeEach(() => {
    staff.isOwner = true;
});

describe('buttons of Medusa that nobody may use', () => {
    it('are hidden for the owner too', () => {
        const hidden = hiddenAt('/products/prod_1');
        expect(hidden).toContain('/settings/translations');
        expect(hidden).toContain('/products/create');
        expect(hidden).not.toContain(MENU);
    });
});

describe('buttons of Medusa that staff may not use', () => {
    beforeEach(() => {
        staff.isOwner = false;
    });

    it.each(['/products/prod_1', '/categories/pcat_1', '/inventory/item_1'])(
        'are hidden at %s',
        (address) => {
            expect(hiddenAt(address)).toContain(`main ${MENU}`);
        },
    );

    it('leave the sorting above a list alone', () => {
        const hidden = hiddenAt('/products');
        expect(hidden).toContain(`main td ${MENU}`);
        expect(hidden).not.toContain(`main ${MENU}`);
    });

    it.each(['/orders/order_1', '/bonnen', '/afhalen'])(
        'are not touched at %s',
        (address) => {
            expect(hiddenAt(address)).not.toContain(MENU);
        },
    );
});
