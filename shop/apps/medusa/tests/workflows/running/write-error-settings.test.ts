import { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import { expect, it, vi } from 'vitest';

import { writeErrorSettings } from '../../../src/workflows/running/write-error-settings.ts';

const { set } = vi.hoisted(() => ({ set: vi.fn() }));

vi.mock('../../../src/lib/redis.ts', () => ({
    withRedis: (work: (redis: unknown) => unknown) => work({ set }),
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => ErrorsSettings.parse({ serverTraces: 0.1 }),
}));

it('writes the whole group for every program', async () => {
    await writeErrorSettings();
    const [key, text] = set.mock.calls[0] ?? [];
    expect(key).toBe('settings:errors');
    expect(ErrorsSettings.parse(JSON.parse(String(text)))).toMatchObject({
        enabled: true,
        serverTraces: 0.1,
    });
});
