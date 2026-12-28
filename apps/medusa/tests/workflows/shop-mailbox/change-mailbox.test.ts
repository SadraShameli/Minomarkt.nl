import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { pretendEventBus } from '@minomarkt/medusa/tests/workflows/pretend-event-bus';
import { MessagesSettings } from '@minomarkt/shared/settings/messages';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { SYSTEM_MODULE } from '~/modules/system/index';
import { changeMailbox } from '~/workflows/shop-mailbox/change-mailbox';
import { confirmMailbox } from '~/workflows/shop-mailbox/confirm-mailbox';

const calls = vi.hoisted(() => ({
    changeSetting: vi.fn(),
    deleteOneTimeLinks: vi.fn(),
    emit: vi.fn(),
    listOneTimeLinks: vi.fn(),
    logAction: vi.fn(),
    makeLink: vi.fn(),
    raiseAlert: vi.fn(),
    readSettings: vi.fn(),
    undoSettingChange: vi.fn(),
    updateOneTimeLinks: vi.fn(),
    useLink: vi.fn(),
}));

vi.mock('~/modules/system/settings/read', () => ({
    forgetSettings: vi.fn(),
    readSettings: calls.readSettings,
}));
vi.mock('~/workflows/messages/raise-alert', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    const raise = sdk.createStep(
        'raise-alert',
        async (alert: Record<string, unknown>) => {
            calls.raiseAlert(alert);
            return new sdk.StepResponse(null);
        },
    );
    return {
        raiseAlert: (
            kind: string,
            subject: unknown,
            values: unknown,
            options: object = {},
        ) => raise({ ...options, kind, subject, values }),
    };
});
vi.mock('~/workflows/access/log-action', async () => {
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
const NEW = 'new@example.test';
const LINK = { id: 'link_2', subject: owner.id, target: NEW };

let scope: MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue(calls));
    scope.register(SYSTEM_MODULE, asValue(calls));
    scope.register(Modules.EVENT_BUS, asValue(pretendEventBus(calls.emit)));
    calls.readSettings.mockResolvedValue(MessagesSettings.parse({}));
    calls.makeLink.mockResolvedValue({
        code: 'invented code',
        expiresAt: new Date('2030-01-09T12:00:00Z'),
        id: LINK.id,
    });
    calls.useLink.mockResolvedValue(LINK);
    calls.listOneTimeLinks.mockResolvedValue([{ id: LINK.id }]);
    calls.changeSetting.mockResolvedValue({
        outcome: 'saved',
        previous: null,
        version: 'setver_2',
    });
});

describe('another mailbox', () => {
    const ask = () =>
        changeMailbox(scope).run({ input: { address: NEW, person: owner } });

    it('asks the new address and changes nothing yet', async () => {
        await ask();
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            kind: 'mailbox_confirm',
            mailbox: NEW,
            subject: { event: LINK.id, id: 'shop', type: 'shop_mailbox' },
            values: {
                address: '/winkelmail/?code=invented+code',
                expiresAt: '2030-01-09T12:00:00.000Z',
            },
        });
        expect(calls.changeSetting).not.toHaveBeenCalled();
    });

    it('writes the log without the address', async () => {
        await ask();
        expect(calls.logAction).toHaveBeenCalledOnce();
        expect(JSON.stringify(calls.logAction.mock.calls)).not.toContain(NEW);
    });

    it('is refused while its mail is off', async () => {
        calls.readSettings.mockResolvedValue(
            MessagesSettings.parse({
                kinds: { shop_mailbox_confirm: false },
            }),
        );
        await expect(ask()).rejects.toMatchObject({
            code: 'shop:message_off',
        });
        expect(calls.makeLink).not.toHaveBeenCalled();
    });
});

describe('the link in the mail', () => {
    const confirm = () =>
        confirmMailbox(scope).run({ input: { code: 'invented code' } });

    it('tells the old address before the new one counts', async () => {
        await confirm();
        expect(calls.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            kind: 'mailbox_changed',
            subject: { event: LINK.id, id: 'shop', type: 'shop_mailbox' },
            values: { newEmail: NEW },
        });
        const [told] = calls.raiseAlert.mock.invocationCallOrder;
        const [written] = calls.changeSetting.mock.invocationCallOrder;
        expect(told).toBeLessThan(written ?? 0);
        const [[{ change }]] = calls.changeSetting.mock.calls as [
            [{ change: (stored: object) => object }],
        ];
        expect(change({ kinds: {}, shopMailbox: 'old@example.test' })).toEqual({
            kinds: {},
            shopMailbox: NEW,
        });
    });

    it('does not count after a newer request', async () => {
        calls.listOneTimeLinks.mockResolvedValue([{ id: 'link_3' }]);
        await expect(confirm()).rejects.toMatchObject({
            code: 'shop:link_expired',
        });
        expect(calls.changeSetting).not.toHaveBeenCalled();
    });

    it('works again when saving failed', async () => {
        calls.changeSetting.mockRejectedValue(new Error('invented fault'));
        await expect(confirm()).rejects.toThrow('invented fault');
        expect(calls.updateOneTimeLinks).toHaveBeenCalledExactlyOnceWith({
            id: LINK.id,
            used_at: null,
        });
    });
});
