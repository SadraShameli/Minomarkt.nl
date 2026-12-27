import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { CorrectionDrawer } from '~/admin/components/customers/correction-drawer';

const { askQuestion } = vi.hoisted(() => ({ askQuestion: vi.fn() }));

vi.mock('~/admin/components/access/ask-question', () => ({ askQuestion }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

async function openAndType(
    initial: Readonly<Record<string, string>>,
    name: string,
): Promise<void> {
    showInDashboard(
        <CorrectionDrawer
            initial={initial}
            send={() => ({ address: '/admin/shop/customers/cus_1' })}
            title="Aanpassen"
        >
            <button type="button">Open</button>
        </CorrectionDrawer>,
    );
    fireEvent.click(screen.getByText('Open'));
    fireEvent.change(await screen.findByLabelText(`account.fields.${name}`), {
        target: { value: 'Voorbeeld' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'account.cancel' }));
}

beforeEach(() => {
    askQuestion.mockReset().mockResolvedValue(false);
});

it('asks before several fields are thrown away', async () => {
    await openAndType({ firstName: '', lastName: '' }, 'lastName');
    await waitFor(() => expect(askQuestion).toHaveBeenCalledOnce());
    expect(screen.getByRole('dialog')).toBeDefined();
});

it('closes at once with a single word', async () => {
    await openAndType({ order: '' }, 'order');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(askQuestion).not.toHaveBeenCalled();
});
