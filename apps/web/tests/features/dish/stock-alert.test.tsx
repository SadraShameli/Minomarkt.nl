import { ProblemCode } from '@minomarkt/shared/problems';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { StockAlert } from '~/features/dish/stock-alert';

const { submitStockAlert } = vi.hoisted(() => ({ submitStockAlert: vi.fn() }));

vi.mock(
    '~/components/human-check/human-check',
    () => import('@minomarkt/web/tests/stubs/human-check'),
);
vi.mock('~/features/dish/stock-alert-action', () => ({ submitStockAlert }));

function showForm(
    availability: DishAvailability = DishAvailability.SoldOut,
    isEnabled = true,
): void {
    render(
        <StockAlert
            dish={{ availability, id: 'dish' }}
            isEnabled={isEnabled}
        />,
    );
}

function send(email: string): void {
    fireEvent.change(screen.getByLabelText(/Wil je een e-mail/), {
        target: { value: email },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mail mij' }));
}

beforeEach(() => {
    submitStockAlert.mockResolvedValue({ received: true });
});

afterEach(() => {
    cleanup();
    vi.resetAllMocks();
});

it.each([
    ['the setting is off', DishAvailability.SoldOut, false],
    ['the dish can be ordered', DishAvailability.Available, true],
    ['the preorder is full', DishAvailability.PreorderFull, true],
])('shows nothing when %s', (_, availability, isEnabled) => {
    showForm(availability, isEnabled);
    expect(screen.queryByRole('button')).toBeNull();
});

it('asks for a good address first', async () => {
    showForm();
    send('geen adres');
    await screen.findByText('Vul een geldig e-mailadres in.');
    expect(screen.getByRole('alert').className).toContain('text-primary-800');
    expect(screen.getByRole('alert').className).not.toContain(
        'text-primary-700',
    );
    expect(submitStockAlert).not.toHaveBeenCalled();
});

it('sends dish and address and says where to look', async () => {
    showForm();
    send('gast@example.test');
    await screen.findByRole('status');
    expect(submitStockAlert).toHaveBeenCalledExactlyOnceWith(
        { dishId: 'dish', email: 'gast@example.test' },
        'token',
    );
});

it('keeps the address when the shop refuses', async () => {
    submitStockAlert.mockResolvedValue({
        code: ProblemCode.Busy,
        values: {},
    });
    showForm();
    send('gast@example.test');
    await screen.findByText('Er ging iets mis. Probeer het opnieuw.');
    await waitFor(() => {
        expect(screen.getByDisplayValue('gast@example.test')).toBeDefined();
    });
});
