import type { SubscriberArgs } from '@medusajs/framework';
import { ShopEvent } from '@minomarkt/shared/events';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, expect, it, vi } from 'vitest';

import listener, {
    config,
} from '../../../src/subscribers/errors/settings-changed.ts';

const { writeErrorSettings } = vi.hoisted(() => ({
    writeErrorSettings: vi.fn(),
}));

vi.mock('../../../src/workflows/running/write-error-settings.ts', () => ({
    writeErrorSettings,
}));

function hear(group: SettingGroup): Promise<void> {
    return listener({
        container: {},
        event: {
            data: { fields: [], group },
            name: ShopEvent.SettingsChanged,
        },
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    writeErrorSettings.mockReset();
});

it('writes the new values of the error reports', async () => {
    expect(config.event).toEqual([ShopEvent.SettingsChanged]);
    await hear(SettingGroup.Errors);
    expect(writeErrorSettings).toHaveBeenCalledTimes(1);
});

it('leaves the other groups alone', async () => {
    await hear(SettingGroup.Pickup);
    expect(writeErrorSettings).not.toHaveBeenCalled();
});
