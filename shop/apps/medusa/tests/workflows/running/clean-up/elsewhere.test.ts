import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { forgetReceivers } from '../../../../src/workflows/running/clean-up/elsewhere.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('../../../../src/workflows/messages/forget-receiver.ts', () => ({
    forgetReceiver: () => ({ run }),
}));

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-04-10T02:00:00.000Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

it('forgets receivers after 90 days and counts both tables', async () => {
    run.mockResolvedValue({ result: { messages: 3, notifications: 2 } });
    expect(await forgetReceivers({} as MedusaContainer)).toBe(5);
    expect(run).toHaveBeenCalledWith({
        input: { before: new Date('2027-01-10T02:00:00.000Z') },
    });
});
