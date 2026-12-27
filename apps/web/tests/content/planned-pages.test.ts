import { expect, it, vi } from 'vitest';

import { startPlannedPages } from '~/content/planned-pages';

const { getPayload } = vi.hoisted(() => ({ getPayload: vi.fn() }));

vi.mock('payload', () => ({ getPayload }));
vi.mock('~/payload.config', () => ({ default: {} }));

it('starts the clock for planned pages', async () => {
    getPayload.mockResolvedValue({});
    await startPlannedPages();
    expect(getPayload).toHaveBeenCalledWith({ config: {}, cron: true });
});

it('lets the site start without a database', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    getPayload.mockRejectedValue(new Error('No database'));
    await expect(startPlannedPages()).resolves.toBeUndefined();
    expect(said).toHaveBeenCalledOnce();
    said.mockRestore();
});
