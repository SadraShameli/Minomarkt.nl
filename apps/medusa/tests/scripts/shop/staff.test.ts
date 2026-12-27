import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import staff from '~/scripts/shop/staff';

const { makeOwner, planOwner, readStaff } = vi.hoisted(() => ({
    makeOwner: vi.fn(),
    planOwner: vi.fn(),
    readStaff: vi.fn(),
}));

vi.mock('~/modules/staff/overview', () => ({ readStaff }));
vi.mock('~/scripts/make-owner', async (load) => ({
    ...(await load<object>()),
    makeOwner,
    planOwner,
}));

const scope = {} as MedusaContainer;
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
    scope,
};
const WANTED = { email: 'owner@example.test', name: 'Invented Owner' };

const { list, owner } = staff.works;

beforeEach(() => {
    vi.resetAllMocks();
});

describe('staff list', () => {
    it('shows everybody with their role, as the page', async () => {
        const member = {
            email: 'cook@example.test',
            id: 'staff_cook',
            invitation: { expiresAt: null, isExpired: true, mail: null },
            name: 'Invented Cook',
            on: true,
            role: Role.Staff,
            secondStepDone: false,
            telegramNumbers: ['1001', '1002'],
            userId: null,
        };
        readStaff.mockResolvedValue([member]);
        expect(await list?.run(context, {})).toEqual({
            rows: [
                {
                    aan: true,
                    'e-mailadres': 'cook@example.test',
                    naam: 'Invented Cook',
                    rol: 'medewerker',
                    telegram: '1001, 1002',
                    'tweede stap': false,
                    uitnodiging: 'verlopen',
                },
            ],
        });
        expect(readStaff).toHaveBeenCalledWith(scope, {
            channel: Channel.System,
            person: matching(
                expect.objectContaining({ staffId: 'staff_owner' }),
            ),
        });
    });

    it('is personal data', () => {
        expect(list?.action).toBe(StaffAction.StaffChange);
    });
});

describe('staff owner', () => {
    it('works while there is no person yet, with confirm', async () => {
        const link = 'https://dashboard.example.test/app/invite?token=made-up';
        makeOwner.mockResolvedValue({ link, work: 'invited' });
        expect(owner).toMatchObject({
            changes: true,
            needsConfirm: true,
            withoutPerson: true,
        });
        const answer = await owner?.run({ ...context, person: null }, WANTED);
        expect(answer).toEqual({
            lines: [expect.stringContaining('uitgenodigd'), link],
        });
        expect(makeOwner).toHaveBeenCalledWith(scope, WANTED);
    });

    it('only says what would happen with test', async () => {
        planOwner.mockResolvedValue({ work: 'reset' });
        if (!owner?.changes) {
            throw new Error('This command changes something.');
        }
        expect(await owner.test(context, WANTED)).toEqual({
            lines: [expect.stringContaining('tweede stap')],
        });
        expect(makeOwner).not.toHaveBeenCalled();
    });
});
