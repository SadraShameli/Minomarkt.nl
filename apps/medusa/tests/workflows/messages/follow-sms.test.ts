import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SYSTEM_MODULE } from '~/modules/system/index';
import { followSms } from '~/workflows/messages/follow-sms';

import { makeRow } from './pretend-road';

const { captureRepeated, raiseSmsFailed, readSmsState } = vi.hoisted(() => ({
    captureRepeated: vi.fn(),
    raiseSmsFailed: vi.fn(),
    readSmsState: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureRepeated }));
vi.mock('~/modules/bird/service', () => ({
    readSmsState,
    SmsState: {
        Delivered: 'delivered',
        Failed: 'failed',
        Underway: 'underway',
    },
}));
vi.mock('~/workflows/messages/message-alerts', () => ({
    raiseSmsFailed,
}));

const logger = { warn: vi.fn() };
const system = { listMessages: vi.fn(), updateMessages: vi.fn() };
const scope = {
    resolve: (name: string) => (name === SYSTEM_MODULE ? system : logger),
} as unknown as MedusaContainer;

function addSms(...ids: string[]): void {
    system.listMessages.mockResolvedValue(
        ids.map((id) =>
            makeRow({
                channel: 'sms',
                id,
                receiver: '+31612345678',
                service_number: `service-${id}`,
                state: 'sent',
            }),
        ),
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('an SMS that Bird accepted', () => {
    it('is asked for while it is on its way', async () => {
        addSms('msg_1');
        readSmsState.mockResolvedValue('underway');
        await followSms(scope);
        expect(readSmsState).toHaveBeenCalledWith(
            'service-msg_1',
            '+31612345678',
        );
        expect(system.updateMessages).not.toHaveBeenCalled();
    });

    it('is not asked for again once it arrived', async () => {
        addSms('msg_1');
        readSmsState.mockResolvedValue('delivered');
        await followSms(scope);
        expect(system.updateMessages).toHaveBeenCalledWith({
            id: 'msg_1',
            result: 'delivered',
        });
        expect(system.listMessages.mock.calls[0]?.[0]).toMatchObject({
            result: null,
            state: 'sent',
        });
    });

    it('asks staff to call when it did not arrive', async () => {
        addSms('msg_1');
        readSmsState.mockResolvedValue('failed');
        await followSms(scope);
        expect(raiseSmsFailed).toHaveBeenCalledExactlyOnceWith(
            scope,
            expect.objectContaining({ id: 'msg_1' }),
            'not_delivered',
        );
        expect(system.updateMessages).toHaveBeenCalledWith({
            id: 'msg_1',
            result: 'failed',
            state: 'failed',
        });
    });

    it('does not stop the others when Bird gives no answer', async () => {
        addSms('msg_1', 'msg_2');
        readSmsState
            .mockRejectedValueOnce(new Error('+31612345678'))
            .mockResolvedValue('delivered');
        await followSms(scope);
        expect(system.updateMessages).toHaveBeenCalledOnce();
        expect(captureRepeated).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                message: 'The state of an SMS is not known',
            }),
            { fields: { message: 'msg_1' }, tag: 'messages' },
        );
    });
});
