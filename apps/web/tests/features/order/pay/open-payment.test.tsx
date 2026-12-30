import { renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { reportPaymentRedirect } from '~/features/order/actions';
import { useOpenPayment } from '~/features/order/pay/open-payment';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';

vi.mock('~/features/order/actions', () => ({
    reportPaymentRedirect: vi.fn(async () => undefined),
}));
vi.mock('~/lib/i18n/open-address', () => ({
    openAddress: vi.fn(),
    replaceAddress: vi.fn(),
}));

const ORDER = { number: '1042', key: 'invented-key' };
const LINK = 'https://bank.example.test/pay?token=invented&tag=a&tag=b#step';
const BACK = '/afrekenen/bestelling-ontvangen/1042/?code=invented-key';

function show(state: DocumentVisibilityState): void {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
    document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

it('recovers the order without reporting the bank URL', async () => {
    const { result } = renderHook(useOpenPayment);
    vi.mocked(openAddress).mockImplementationOnce(() => {
        throw new Error(LINK);
    });
    await result.current(LINK, ORDER);
    expect(openAddress).toHaveBeenLastCalledWith(BACK);
    expect(reportPaymentRedirect).toHaveBeenCalledExactlyOnceWith(ORDER);
});

it('only resumes after leaving for the bank, once online', async () => {
    const { result } = renderHook(useOpenPayment);
    show('hidden');
    show('visible');
    expect(replaceAddress).not.toHaveBeenCalled();
    await result.current(LINK, ORDER);
    expect(openAddress).toHaveBeenCalledExactlyOnceWith(LINK);
    show('hidden');
    const network = vi
        .spyOn(navigator, 'onLine', 'get')
        .mockReturnValue(false);
    show('visible');
    expect(replaceAddress).not.toHaveBeenCalled();
    network.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    show('visible');
    expect(replaceAddress).toHaveBeenCalledExactlyOnceWith(BACK);
    expect(reportPaymentRedirect).not.toHaveBeenCalled();
});

it('resumes a restored form without submitting another payment', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const { result } = renderHook(useOpenPayment);
    show('visible');
    await result.current(LINK, ORDER);
    const back = Object.assign(new Event('pageshow'), { persisted: true });
    window.dispatchEvent(back);
    expect(replaceAddress).toHaveBeenCalledExactlyOnceWith(BACK);
    expect(openAddress).toHaveBeenCalledOnce();
});
