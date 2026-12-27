import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WITHOUT_WORD } from '~/scripts/shop-runner/define-command';
import refresh from '~/scripts/shop/refresh';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('~/workflows/system/refresh-site', () => ({
    refreshSite: () => ({ run }),
}));

const context = {
    page: 1,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {} as MedusaContainer,
};

const work = refresh.works[WITHOUT_WORD];

beforeEach(() => {
    run.mockReset();
});

describe('the command refresh', () => {
    it('empties the caches as the button does', async () => {
        run.mockResolvedValue({
            result: { emptied: ['site'], unanswered: [] },
        });
        expect(work?.action).toBe(StaffAction.SystemRefresh);
        expect(await work?.run(context, {})).toEqual({
            lines: ['De caches zijn geleegd.'],
        });
        expect(run).toHaveBeenCalledWith({
            input: {
                actor: matching(
                    expect.objectContaining({ staffId: 'staff_owner' }),
                ),
                channel: Channel.System,
                key: matching(expect.any(String)),
            },
        });
    });

    it('fails when the site does not answer', async () => {
        run.mockResolvedValue({
            result: { emptied: [], unanswered: ['site'] },
        });
        await expect(work?.run(context, {})).rejects.toThrow('site');
    });

    it('changes nothing with test', async () => {
        if (!work?.changes) {
            throw new Error('This command changes something.');
        }
        await work.test(context, {});
        expect(run).not.toHaveBeenCalled();
    });
});
