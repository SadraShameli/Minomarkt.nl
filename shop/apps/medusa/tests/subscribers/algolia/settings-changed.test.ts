import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener, {
    config,
} from '~/subscribers/algolia/settings-changed';

const { readSettings, sendOutsideCopy } = vi.hoisted(() => ({
    readSettings: vi.fn(),
    sendOutsideCopy: vi.fn(),
}));

vi.mock('~/lib/outside-copy', () => ({ sendOutsideCopy }));
vi.mock('~/outside-copies/algolia', () => ({
    default: { service: 'algolia' },
    FULL_REBUILD: 'site:full',
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings,
}));

const scope = { resolve: vi.fn() };

async function hear(group: string, ...fields: string[]): Promise<void> {
    await listener({
        container: scope,
        event: { data: { fields, group }, name: 'shop.settings.changed' },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    readSettings.mockReset().mockResolvedValue({ enabled: true });
    sendOutsideCopy.mockReset();
});

describe('changed settings', () => {
    it.each(['enabled', 'appId', 'writeKey'])(
        'fill the list at once after a new %s',
        async (field) => {
            await hear('search', field);
            expect(sendOutsideCopy).toHaveBeenCalledExactlyOnceWith(
                scope,
                { service: 'algolia' },
                'site:full',
            );
        },
    );

    it.each([
        ['search', 'searchKey'],
        ['google', 'enabled'],
    ])('of %s, field %s, start nothing', async (group, field) => {
        await hear(group, field);
        expect(sendOutsideCopy).not.toHaveBeenCalled();
    });

    it('start nothing when search was switched off', async () => {
        readSettings.mockResolvedValue({ enabled: false });
        await hear('search', 'enabled');
        expect(sendOutsideCopy).not.toHaveBeenCalled();
    });

    it('are heard by name', () => {
        expect(config).toEqual({ event: ['shop.settings.changed'] });
    });
});
