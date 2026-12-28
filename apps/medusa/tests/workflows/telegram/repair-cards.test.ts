import { createMedusaContainer } from '@medusajs/framework/utils';
import { ChatEvent } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readCardsToRepair } from '~/workflows/telegram/read/cards-to-repair';
import { repairCards } from '~/workflows/telegram/repair-cards';
import { syncCards } from '~/workflows/telegram/sync-card';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/workflows/telegram/sync-card', () => ({ syncCards: vi.fn() }));
vi.mock(
    '~/workflows/telegram/read/cards-to-repair',
    async (importOriginal) => ({
        ...(await importOriginal<object>()),
        readCardsToRepair: vi.fn(),
    }),
);

const NOW = '2027-01-09T17:00:00.000Z';
const EARLIER = '2027-01-09T16:50:00.000Z';
const CHAT = { events: [ChatEvent.Received], id: 'tgchat_1' };

const scope = createMedusaContainer();

async function repair() {
    const { result } = await repairCards(scope).run();
    return result;
}

function find(orderIds: string[], left: Record<string, string> = {}): void {
    vi.mocked(readCardsToRepair).mockResolvedValue({
        chats: [CHAT],
        left,
        orderIds,
        sms: true,
    } as never);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date(NOW), toFake: ['Date'] });
    vi.mocked(syncCards).mockResolvedValue(0);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('repairing cards', () => {
    it('remembers the chats and nothing else when all is well', async () => {
        find(['order_1', 'order_2'], { order_1: EARLIER });
        expect(await repair()).toEqual({
            chats: ['tgchat_1 received'],
            left: {},
            orders: 2,
            sms: true,
        });
    });

    it('keeps what failed, with the moment it failed first', async () => {
        find(['order_1', 'order_2', 'order_3'], { order_1: EARLIER });
        vi.mocked(syncCards)
            .mockResolvedValueOnce(1)
            .mockRejectedValueOnce(new Error('invented'));
        expect((await repair()).left).toEqual({
            order_1: EARLIER,
            order_2: NOW,
        });
        expect(syncCards).toHaveBeenCalledTimes(3);
    });

    it('stops before the next turn starts and keeps the rest', async () => {
        find(['order_1', 'order_2', 'order_3']);
        vi.mocked(syncCards).mockImplementation(async () => {
            vi.setSystemTime(Date.now() + 60_000);
            return 0;
        });
        expect((await repair()).left).toEqual({ order_3: NOW });
        expect(syncCards).toHaveBeenCalledTimes(2);
    });
});
