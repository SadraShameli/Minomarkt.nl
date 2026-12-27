import { expect, it, vi } from 'vitest';

import keepErrorSettings, { config } from '~/jobs/error-settings';

const { writeErrorSettings } = vi.hoisted(() => ({
    writeErrorSettings: vi.fn(),
}));

vi.mock('~/workflows/running/write-error-settings', () => ({
    writeErrorSettings,
}));

it('writes the settings of error reports every minute', async () => {
    expect(config).toEqual({ name: 'error-settings', schedule: '* * * * *' });
    await keepErrorSettings();
    expect(writeErrorSettings).toHaveBeenCalledOnce();
});

it('fails loud when they cannot be read', async () => {
    writeErrorSettings.mockRejectedValue(new Error('no database'));
    await expect(keepErrorSettings()).rejects.toThrow('no database');
});
