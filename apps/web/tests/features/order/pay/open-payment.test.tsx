import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import { reportPaymentRedirect } from '~/features/order/actions';
import { useOpenPayment } from '~/features/order/pay/open-payment';
import { openAddress, replaceAddress } from '~/lib/i18n/open-address';
import { LONGEST_LEAVING_MS } from '~/lib/page-leaving';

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
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
});

it('recovers the order without reporting the bank URL', async () => {
    const { result } = renderHook(useOpenPayment);
    vi.mocked(openAddress).mockImplementationOnce(() => {
        throw new Error(LINK);
    });
    await act(() => result.current.openPayment(LINK, ORDER));
    expect(openAddress).toHaveBeenLastCalledWith(BACK);
    expect(reportPaymentRedirect).toHaveBeenCalledExactlyOnceWith(ORDER);
});

it('only resumes after leaving for the bank, once online', async () => {
    const { result } = renderHook(useOpenPayment);
    show('hidden');
    show('visible');
    expect(replaceAddress).not.toHaveBeenCalled();
    await act(() => result.current.openPayment(LINK, ORDER));
    expect(openAddress).toHaveBeenCalledExactlyOnceWith(LINK);
    show('hidden');
    const network = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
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
    await act(() => result.current.openPayment(LINK, ORDER));
    const back = Object.assign(new Event('pageshow'), { persisted: true });
    window.dispatchEvent(back);
    expect(replaceAddress).toHaveBeenCalledExactlyOnceWith(BACK);
    expect(openAddress).toHaveBeenCalledOnce();
});

it('recovers a stalled internal navigation', async () => {
    const { result } = renderHook(useOpenPayment);
    await act(() => result.current.openPayment(BACK, ORDER));
    expect(result.current.recovery).toEqual(ORDER);
    expect(openAddress).toHaveBeenCalledExactlyOnceWith(BACK);
});

it('can resume after the first replacement throws', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const { result } = renderHook(useOpenPayment);
    await act(() => result.current.openPayment(LINK, ORDER));
    vi.mocked(replaceAddress).mockImplementationOnce(() => {
        throw new Error('offline');
    });
    show('hidden');
    show('visible');
    window.dispatchEvent(new Event('online'));
    expect(replaceAddress).toHaveBeenCalledTimes(2);
});

it('keeps recovery available when navigation silently stops', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(useOpenPayment);
    show('visible');
    await act(() => result.current.openPayment(LINK, ORDER));
    expect(result.current.recovery).toEqual(ORDER);
    await vi.advanceTimersByTimeAsync(LONGEST_LEAVING_MS);
    expect(reportPaymentRedirect).toHaveBeenCalledExactlyOnceWith(ORDER);
    expect(openAddress).toHaveBeenCalledExactlyOnceWith(LINK);
    expect(replaceAddress).not.toHaveBeenCalled();
});
