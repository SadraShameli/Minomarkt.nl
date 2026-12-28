import { beforeEach, expect, it, vi } from 'vitest';

import { startContent } from '~/server/content/start';

const { captureError, forNobody, openPayload } = vi.hoisted(() => ({
    captureError: vi.fn(),
    forNobody: vi.fn((work: () => unknown) => work()),
    openPayload: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError }));
vi.mock('~/server/content/read', () => ({ openPayload }));

beforeEach(() => {
    vi.clearAllMocks();
    openPayload.mockResolvedValue({});
});

it('opens Payload for nobody', async () => {
    await startContent();
    expect(openPayload).toHaveBeenCalledOnce();
    expect(forNobody).toHaveBeenCalledBefore(openPayload);
    expect(captureError).not.toHaveBeenCalled();
});

it('tells it and goes on when the database is away', async () => {
    const fault = new Error('no database');
    openPayload.mockRejectedValue(fault);
    await expect(startContent()).resolves.toBeUndefined();
    expect(captureError).toHaveBeenCalledExactlyOnceWith(fault, {
        tag: 'content-database',
    });
});
