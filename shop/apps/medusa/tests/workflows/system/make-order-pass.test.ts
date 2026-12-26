import { createMedusaContainer } from '@medusajs/framework/utils';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { startOrderPass } from '../../../src/workflows/system/make-order-pass.ts';

const UNTIL = '2030-01-09T13:00:00.000Z';

const calls = vi.hoisted(() => ({
    askConfirmation: vi.fn(),
    logAction: vi.fn(),
    readSettings: vi.fn(),
    saveOrderPass: vi.fn(),
    useConfirmation: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({ SITE_ADDRESS: 'https://example.test' }),
}));
vi.mock('../../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: calls.askConfirmation,
    useConfirmation: calls.useConfirmation,
}));
vi.mock('../../../src/modules/staff/access/log.ts', () => ({
    actorOf: ({ id }: StaffPerson) => ({ staffId: id }),
    writeRefused: calls.writeRefused,
}));
vi.mock('../../../src/modules/system/order-pass.ts', () => ({
    hashOrderPass: (code: string) => `hash of ${code.length} signs`,
    removeOrderPass: vi.fn(),
    saveOrderPass: calls.saveOrderPass,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: calls.readSettings,
}));
vi.mock('../../../src/workflows/access/log-action.ts', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        logAction: sdk.createStep('log-action', async (line: unknown) => {
            calls.logAction(line);
            return new sdk.StepResponse(null);
        }),
    };
});

const owner: StaffPerson = {
    id: 'staff_1',
    userId: 'user_1',
    name: 'Invented Owner',
    email: 'owner@example.test',
    role: Role.Owner,
    telegramNumbers: [],
    secondStepDone: true,
};

function start(confirmation?: string) {
    return startOrderPass(createMedusaContainer(), owner, { confirmation });
}

beforeEach(() => {
    vi.resetAllMocks();
    calls.readSettings.mockResolvedValue({ enabled: false });
    calls.saveOrderPass.mockResolvedValue(UNTIL);
});

describe('one own test order', () => {
    it('asks first', async () => {
        calls.askConfirmation.mockRejectedValue(new Error('asks'));
        await expect(start()).rejects.toThrow('asks');
        expect(calls.saveOrderPass).not.toHaveBeenCalled();
    });

    it('gives the link once, and never writes the code', async () => {
        const { address, until } = await start('confirmed');
        const code = new URL(address).searchParams.get('code') ?? '';
        expect(address).toMatch(
            /^https:\/\/example\.test\/afrekenen\/testbestelling\/\?code=/,
        );
        expect(code).toMatch(/^[\w-]{43}$/);
        expect(until).toBe(UNTIL);
        expect(calls.logAction).toHaveBeenCalledOnce();
        expect(
            JSON.stringify([
                calls.logAction.mock.calls,
                calls.saveOrderPass.mock.calls.map(([, pass]) => pass),
            ]),
        ).not.toContain(code);
    });

    it.each([undefined, 'confirmed'])(
        'makes nothing while ordering is on',
        async (confirmation) => {
            calls.readSettings.mockResolvedValue({ enabled: true });
            await expect(start(confirmation)).rejects.toMatchObject({
                code: 'shop:not_possible_now',
            });
            expect(calls.writeRefused).toHaveBeenCalledOnce();
            expect(calls.saveOrderPass).not.toHaveBeenCalled();
        },
    );

    it('makes nothing without the right to confirm', async () => {
        calls.useConfirmation.mockRejectedValue(new Error('not allowed'));
        await expect(start('confirmed')).rejects.toThrow('not allowed');
        expect(calls.saveOrderPass).not.toHaveBeenCalled();
    });
});
