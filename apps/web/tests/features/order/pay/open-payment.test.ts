import { expect, it, vi } from 'vitest';

import { reportPaymentRedirect } from '~/features/order/actions';
import { openPayment } from '~/features/order/pay/open-payment';
import { openAddress } from '~/lib/i18n/open-address';

vi.mock('~/features/order/actions', () => ({
    reportPaymentRedirect: vi.fn(async () => undefined),
}));
vi.mock('~/lib/i18n/open-address', () => ({ openAddress: vi.fn() }));

it('recovers the order without reporting the bank URL', async () => {
    const order = { number: '1042', key: 'invented-key' };
    const link = 'https://bank.example.test/pay?token=invented';
    vi.mocked(openAddress).mockImplementationOnce(() => {
        throw new Error(link);
    });
    await openPayment(link, order);
    expect(openAddress).toHaveBeenLastCalledWith(
        '/afrekenen/bestelling-ontvangen/1042/?code=invented-key',
    );
    expect(reportPaymentRedirect).toHaveBeenCalledExactlyOnceWith(order);
    await openPayment(link, order);
    expect(reportPaymentRedirect).toHaveBeenCalledOnce();
});
