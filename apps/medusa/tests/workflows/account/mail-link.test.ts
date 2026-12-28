import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import {
    createWorkflow,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { MessageKind } from '@minomarkt/shared/values/message-kinds';
import { LinkKind } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { mailLink } from '~/workflows/account/mail-link';
import { linkAddress } from '~/workflows/account/one-time-links';

const { queue } = vi.hoisted(() => ({ queue: vi.fn() }));

vi.mock('~/workflows/messages/queue-message', async () => {
    const sdk = await import('@medusajs/framework/workflows-sdk');
    return {
        NO_MAIL_ROOM: 'no_mail_room',
        queueMessage: sdk.createStep(
            'queue-message',
            async (message) => new sdk.StepResponse(await queue(message)),
        ),
    };
});

const EMAIL = 'noor@example.test';
const ENDS = new Date('2030-01-09T12:00:00Z');

const mailTwice = createWorkflow(
    'test-mail-two-links',
    (input: WorkflowData<{ customerId: string | null }>) => {
        const mail = transform({ input }, ({ input: { customerId } }) => ({
            customerId,
            kind: MessageKind.PasswordReset,
            link: {
                kind: LinkKind.SetPassword,
                subject: customerId,
                target: EMAIL,
            },
            receiver: EMAIL,
            values: { firstName: 'Noor' },
        }));
        mailLink(mail);
        return new WorkflowResponse(
            mailLink(mail, {
                link: 'second-link',
                mail: 'second-mail',
                room: 'second-room',
            }),
        );
    },
);

const people = { deleteOneTimeLinks: vi.fn(), makeLink: vi.fn() };
const scope = createMedusaContainer();
scope.register(PEOPLE_MODULE, asValue(people));

const mailed = (id: string, subject: object) => ({
    key: `account:password_reset:${id}`,
    kind: 'password_reset',
    receiver: EMAIL,
    subject,
    values: {
        address: linkAddress(LinkKind.SetPassword, `code of ${id}`),
        expiresAt: ENDS.toISOString(),
        firstName: 'Noor',
    },
});

beforeEach(() => {
    vi.resetAllMocks();
    queue.mockResolvedValue({ id: 'msg_1' });
    for (const id of ['link_1', 'link_2']) {
        people.makeLink.mockResolvedValueOnce({
            code: `code of ${id}`,
            expiresAt: ENDS,
            id,
        });
    }
});

describe('a mail with a link', () => {
    it('has one key per link, so nobody gets it twice', async () => {
        const { result } = await mailTwice(scope).run({
            input: { customerId: 'cus_1' },
        });
        expect(result).toBe('link_2');
        const subject = { id: 'cus_1', type: 'customer' };
        expect(queue.mock.calls).toEqual([
            [mailed('link_1', subject)],
            [mailed('link_2', subject)],
        ]);
    });

    it('is about the link itself without an account', async () => {
        await mailTwice(scope).run({ input: { customerId: null } });
        expect(queue).toHaveBeenCalledWith(
            mailed('link_1', { id: 'link_1', type: 'link' }),
        );
    });

    it('is refused, without a link, when the month has no room', async () => {
        queue.mockResolvedValueOnce({ id: 'msg_1' });
        queue.mockResolvedValueOnce('no_mail_room');
        await expect(
            mailTwice(scope).run({ input: { customerId: 'cus_1' } }),
        ).rejects.toMatchObject({
            code: 'shop:mail_limit',
            message: '{"period":"month"}',
        });
        expect(people.deleteOneTimeLinks).toHaveBeenCalledTimes(2);
    });

    it('leaves no link behind when a mail fails', async () => {
        queue.mockResolvedValueOnce({ id: 'msg_1' });
        queue.mockRejectedValueOnce(new Error('Invented fault'));
        await expect(
            mailTwice(scope).run({ input: { customerId: 'cus_1' } }),
        ).rejects.toThrow('Invented fault');
        expect(people.deleteOneTimeLinks).toHaveBeenCalledTimes(2);
        expect(people.deleteOneTimeLinks).toHaveBeenCalledWith('link_1');
        expect(people.deleteOneTimeLinks).toHaveBeenCalledWith('link_2');
    });
});
