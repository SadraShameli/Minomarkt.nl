import { expect, it, vi } from 'vitest';

import { reportPaymentRedirect } from '~/features/order/actions';
import { openPayment } from '~/features/order/pay/open-payment';
import { openAddress } from '~/lib/i18n/open-address';

vi.mock('~/features/order/actions', () => ({
    reportPaymentRedirect: vi.fn(async () => undefined),
}));
vi.mock('~/lib/i18n/open-address', () => ({ openAddress: vi.fn() }));

it('reports a blocked redirect without passing the bank URL', () => {
    const order = { number: '1042', key: 'invented-key' };
    const link = 'https://bank.example.test/pay?token=invented';
    vi.mocked(openAddress).mockImplementationOnce(() => {
        throw new Error(link);
    });
    expect(() => openPayment(link, order)).toThrow('Payment navigation failed');
    expect(reportPaymentRedirect).toHaveBeenCalledExactlyOnceWith(order);
    openPayment(link, order);
    expect(reportPaymentRedirect).toHaveBeenCalledOnce();
});
