import { beforeEach, expect, it, vi } from 'vitest';

import { GENERAL_FAULT } from '~/components/problem-text/general';
import { orderAgainWithoutScripts } from '~/features/order-again/without-scripts';

const mocks = vi.hoisted(() => ({
    goWithMessages: vi.fn(),
    submitOrderAgain: vi.fn(),
}));

vi.mock('~/components/messages/pass-messages', () => mocks);
vi.mock('~/features/order-again/actions', () => mocks);

const ORDER = { key: 'order-key', number: '1042' };
const MESSAGES = [{ kind: 'success', text: '1 product opnieuw toegevoegd.' }];

beforeEach(() => {
    vi.resetAllMocks();
    mocks.submitOrderAgain.mockResolvedValue(MESSAGES);
});

it('goes to the cart and takes the messages with it', async () => {
    await orderAgainWithoutScripts({ fromLink: true, order: ORDER });
    const key: unknown = expect.stringMatching(/.{8,}/);
    expect(mocks.submitOrderAgain).toHaveBeenCalledExactlyOnceWith({
        fromLink: true,
        key,
        order: ORDER,
    });
    expect(mocks.goWithMessages).toHaveBeenCalledExactlyOnceWith(
        '/cart/',
        MESSAGES,
    );
});

it('says that it went wrong when the shop does not answer', async () => {
    mocks.submitOrderAgain.mockResolvedValue(null);
    await orderAgainWithoutScripts({ fromLink: true, order: ORDER });
    expect(mocks.goWithMessages).toHaveBeenCalledExactlyOnceWith('/cart/', [
        { kind: 'error', text: GENERAL_FAULT },
    ]);
});
