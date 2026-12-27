import { Channel } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OWNER_CONFIRMS, registerStaff } from '../register-staff.ts';
import { runCli } from '../run-cli.ts';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('~/workflows/system/refresh-site', () => ({
    refreshSite: () => ({ run }),
}));

beforeEach(() => {
    run.mockReset();
    registerStaff();
});

describe('the command refresh', () => {
    it('empties the caches as the button does', async () => {
        run.mockResolvedValue({
            result: { emptied: ['site'], unanswered: [] },
        });
        expect(await runCli('refresh', ...OWNER_CONFIRMS)).toEqual({
            exitCode: 0,
            output: 'De caches zijn geleegd.\n',
        });
        expect(run).toHaveBeenCalledWith({
            input: {
                actor: expect.objectContaining({
                    staffId: 'staff_owner',
                }) as unknown,
                channel: Channel.System,
                key: expect.any(String) as unknown,
            },
        });
    });

    it('fails when the site does not answer', async () => {
        run.mockResolvedValue({
            result: { emptied: [], unanswered: ['site'] },
        });
        const { exitCode, output } = await runCli('refresh', ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain('site');
    });
});
