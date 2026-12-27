import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepMessage } from '~/lib/kept-message';
import { readSendFault } from '~/lib/sending';
import {
    LettermintService,
    releaseAtLettermint,
} from '~/modules/lettermint/service';

type SentInit = Pick<RequestInit, 'headers' | 'method'> & { body: string };

const { answer, keys } = vi.hoisted(() => ({
    answer: vi.fn<(url: URL, init: SentInit) => Promise<Response>>(),
    keys: new Map<string, string>(),
}));

vi.mock('~/lib/kept-message', () => ({ keepMessage: vi.fn() }));

vi.mock('~/modules/system/settings/read', () => ({
    readKey: async (_group: string, name: string) => {
        const value = keys.get(name);
        return value === undefined
            ? { ok: false, reason: 'missing' }
            : { ok: true, value };
    },
}));

const RECEIVER = 'guest@example.test';
const KEY = 'order:order_1:order_confirmed';

const MAIL = {
    channel: 'email',
    content: {
        headers: { 'List-Unsubscribe': '<https://shop.example.test/stop>' },
        html: '<p>Bedankt</p>',
        replyTo: 'mailbox@example.test',
        subject: 'Je bestelling',
        text: 'Bedankt',
    },
    from: 'Winkel <shop@example.test>',
    provider_data: { key: KEY, message: 'msg_1', route: 'transactional' },
    template: 'order_confirmed',
    to: RECEIVER,
};

const service = new LettermintService();

function json(
    status: number,
    body: unknown,
    headers: Record<string, string> = {},
): Response {
    return Response.json(body, { headers, status });
}

function conflict(reason: string, isUnknown: boolean): Response {
    return json(409, {
        error: {
            code: 'IDEMPOTENCY_CONFLICT',
            details: { outcome_unknown: isUnknown, reason },
            message: `About ${RECEIVER}`,
        },
        message: `About ${RECEIVER}`,
    });
}

function listed(tags: { name: string; value: string }[] | null): Response {
    return json(200, {
        data: tags === null ? [] : [{ id: 'mail_found', tags }],
        next_cursor: null,
    });
}

const FOUND = [{ name: 'message', value: 'msg_1' }];

function sentKeys(): (string | null)[] {
    return answer.mock.calls
        .filter(([url]) => url.pathname.endsWith('/send'))
        .map(([, { headers }]) => new Headers(headers).get('idempotency-key'));
}

async function faultOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    expect(String(error)).not.toContain(RECEIVER);
    expect(String(error)).not.toContain('invented-key');
    return readSendFault(error);
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubEnv('TEST_RECEIVERS', '');
    vi.stubGlobal('fetch', async (url: string, init: SentInit) =>
        answer(new URL(url), init),
    );
    keys.clear();
    keys.set('lettermintKey', 'invented-key');
    keys.set('lettermintTeamKey', 'invented-key-of-the-team');
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('sending', () => {
    it('gives Lettermint everything of the mail, and its key', async () => {
        answer.mockResolvedValue(
            json(202, { message_id: 'mail_1', status: 'pending' }),
        );
        expect(await service.send(MAIL)).toEqual({ id: 'mail_1' });
        const init = answer.mock.calls[0]?.[1];
        expect(JSON.parse(String(init?.body))).toEqual({
            from: MAIL.from,
            headers: MAIL.content.headers,
            html: MAIL.content.html,
            reply_to: ['mailbox@example.test'],
            route: 'transactional',
            settings: { track_clicks: false, track_opens: false },
            subject: MAIL.content.subject,
            tags: [
                { name: 'kind', value: 'order_confirmed' },
                { name: 'message', value: 'msg_1' },
            ],
            text: MAIL.content.text,
            to: [RECEIVER],
        });
        expect(sentKeys()).toEqual([KEY]);
    });

    it('takes pictures along in the mail itself', async () => {
        const attachments = [
            {
                content: 'aW52ZW50ZWQ=',
                content_id: 'foto-1@test-mail',
                content_type: 'image/png',
                filename: 'foto-1',
            },
        ];
        const html = '<img src="cid:foto-1@test-mail">';
        const mail = {
            ...MAIL,
            content: { ...MAIL.content, attachments, html },
        };
        answer.mockResolvedValue(
            json(202, { message_id: 'mail_1', status: 'pending' }),
        );
        await service.send(mail);
        const sent: unknown = JSON.parse(
            String(answer.mock.calls[0]?.[1].body),
        );
        expect(sent).toMatchObject({ attachments, html });

        vi.stubEnv('SHOP_MODE', 'local');
        await service.send(mail);
        expect(keepMessage).toHaveBeenCalledWith(
            'msg_1',
            expect.objectContaining({
                html: '<img src="data:image/png;base64,aW52ZW50ZWQ=">',
            }),
        );
    });

    it('takes the broadcast route when the kind asks for it', async () => {
        answer.mockResolvedValue(
            json(202, { message_id: 'mail_1', status: 'pending' }),
        );
        await service.send({
            ...MAIL,
            provider_data: { ...MAIL.provider_data, route: 'broadcast' },
        });
        expect(String(answer.mock.calls[0]?.[1].body)).toContain(
            '"route":"broadcast"',
        );
    });

    it('stops at a mail without a reply address', async () => {
        const { replyTo: _, ...content } = MAIL.content;
        await expect(service.send({ ...MAIL, content })).rejects.toThrow(
            'replyTo',
        );
        expect(answer).not.toHaveBeenCalled();
    });
});

describe('an answer of Lettermint', () => {
    it.each([
        [401, {}, {}, 'key_refused', null],
        [403, {}, {}, 'key_refused', null],
        [
            422,
            { errors: { 'to.0': [`${RECEIVER} is wrong`] }, message: 'x' },
            {},
            'receiver_wrong',
            null,
        ],
        [
            422,
            { errors: { subject: ['too long'] }, message: 'x' },
            {},
            'rejected',
            null,
        ],
        [
            422,
            { error: { code: 'VALIDATION_ERROR', message: RECEIVER } },
            {},
            'mails_refused',
            null,
        ],
        [422, { message: RECEIVER }, {}, 'mails_refused', null],
        [400, { message: RECEIVER }, {}, 'rejected', null],
        [429, {}, { 'retry-after': '40' }, 'too_many', 40],
        [500, {}, {}, 'no_answer', null],
        [503, {}, { 'retry-after': '90' }, 'no_answer', 90],
    ])('%i %j is named', async (status, body, headers, name, waitSeconds) => {
        answer.mockResolvedValue(json(status, body, headers));
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            name,
            status,
            waitSeconds,
        });
    });

    it.each([
        [
            'no connection',
            async () => {
                throw new Error(RECEIVER);
            },
        ],
        ['a page', async () => new Response('<html>', { status: 502 })],
        ['an empty yes', async () => new Response('', { status: 202 })],
    ])('%s is no answer', async (_name, give) => {
        answer.mockImplementation(give);
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            mayBeSent: true,
            name: 'no_answer',
        });
    });
});

describe('a key that was used before', () => {
    const STILL_RUNNING = 'concurrent_idempotent_requests';
    const OTHER_BODY = 'invalid_idempotent_request';

    it.each([
        [STILL_RUNNING, false],
        [STILL_RUNNING, true],
        [OTHER_BODY, false],
    ])('%s, unknown %s: found by its tag is sent', async (reason, unknown) => {
        answer.mockResolvedValueOnce(conflict(reason, unknown));
        answer.mockResolvedValueOnce(listed(FOUND));
        expect(await service.send(MAIL)).toEqual({ id: 'mail_found' });
        const url = answer.mock.calls[1]?.[0];
        const init = answer.mock.calls[1]?.[1];
        expect(url?.searchParams.get('filter[tags][0][value]')).toBe('msg_1');
        expect(new Headers(init?.headers).get('authorization')).toBe(
            'Bearer invented-key-of-the-team',
        );
    });

    it('waits while the first request is still running', async () => {
        answer.mockResolvedValueOnce(conflict(STILL_RUNNING, false));
        answer.mockResolvedValueOnce(listed(null));
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            isFinal: false,
            name: 'busy',
        });
        expect(sentKeys()).toEqual([KEY]);
    });

    it('takes the next key when the old one can never send again', async () => {
        answer.mockResolvedValueOnce(conflict(STILL_RUNNING, true));
        answer.mockResolvedValueOnce(listed(null));
        answer.mockResolvedValueOnce(
            json(202, { message_id: 'mail_2', status: 'pending' }),
        );
        expect(await service.send(MAIL)).toEqual({ id: 'mail_2' });
        expect(sentKeys()).toEqual([KEY, `${KEY}#2`]);
    });

    it('does not trust a mail with another tag', async () => {
        answer.mockResolvedValueOnce(conflict(STILL_RUNNING, false));
        answer.mockResolvedValueOnce(
            listed([{ name: 'message', value: 'msg_10' }]),
        );
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            name: 'busy',
        });
    });

    it.each([
        [500, 'no_answer'],
        [422, 'no_answer'],
        [401, 'key_refused'],
    ])('sends nothing when the search gives %i', async (status, name) => {
        answer.mockResolvedValueOnce(conflict(STILL_RUNNING, true));
        answer.mockResolvedValueOnce(json(status, {}));
        expect(await faultOf(service.send(MAIL))).toMatchObject({ name });
        expect(sentKeys()).toEqual([KEY]);
    });

    it('names a missing team key', async () => {
        keys.delete('lettermintTeamKey');
        answer.mockResolvedValueOnce(conflict(STILL_RUNNING, true));
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            name: 'key_missing',
        });
    });
});

describe('the modes', () => {
    it('keeps the mail on the computer in local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await service.send(MAIL)).toEqual({});
        expect(answer).not.toHaveBeenCalled();
        expect(keepMessage).toHaveBeenCalledWith('msg_1', {
            buttons: [],
            channel: 'email',
            html: MAIL.content.html,
            kind: 'order_confirmed',
            receiver: RECEIVER,
            subject: MAIL.content.subject,
            text: MAIL.content.text,
        });
    });

    it('sends in test only to the receivers of the list', async () => {
        vi.stubEnv('SHOP_MODE', 'test');
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            isFinal: true,
            name: 'held_back',
        });
        expect(answer).not.toHaveBeenCalled();
        vi.stubEnv('TEST_RECEIVERS', RECEIVER);
        answer.mockResolvedValue(
            json(202, { message_id: 'mail_1', status: 'pending' }),
        );
        expect(await service.send(MAIL)).toEqual({ id: 'mail_1' });
    });

    it('waits for a key', async () => {
        keys.clear();
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            isFinal: false,
            name: 'key_missing',
        });
        expect(answer).not.toHaveBeenCalled();
    });
});

describe('a key that Lettermint can never accept', () => {
    it('is refused without a call when sending', async () => {
        keys.set('lettermintKey', 'two words');
        expect(await faultOf(service.send(MAIL))).toMatchObject({
            name: 'key_refused',
        });
        expect(answer).not.toHaveBeenCalled();
    });

    it.each([
        ['two words', 'key_refused'],
        [null, 'key_missing'],
    ])('is named when releasing: %s', async (key, name) => {
        keys.delete('lettermintTeamKey');
        if (key !== null) {
            keys.set('lettermintTeamKey', key);
        }
        expect(await faultOf(releaseAtLettermint(RECEIVER))).toMatchObject({
            name,
        });
        expect(answer).not.toHaveBeenCalled();
    });
});

describe('releasing an address', () => {
    function blocks(...found: [string, string, string][]): Response {
        return json(200, {
            data: found.map(([id, value, reason]) => ({ id, reason, value })),
            next_cursor: null,
        });
    }

    function removed(): string[] {
        return answer.mock.calls
            .filter(([, { method }]) => method === 'DELETE')
            .map(([url]) => url.pathname.split('/').at(-1) ?? '');
    }

    it('removes only this address, and keeps its own refusals', async () => {
        answer.mockResolvedValueOnce(
            blocks(
                ['block_1', 'Guest@example.test', 'hard_bounce'],
                ['block_2', 'other-guest@example.test', 'hard_bounce'],
                ['block_3', RECEIVER, 'unsubscribe'],
                ['block_4', 'example.test', 'hard_bounce'],
            ),
        );
        answer.mockResolvedValue(json(200, { status: 'removed' }));
        expect(await releaseAtLettermint(RECEIVER)).toBe('released');
        expect(removed()).toEqual(['block_1']);
    });

    it('is ready when the address was already gone', async () => {
        answer.mockResolvedValueOnce(
            blocks(['block_1', RECEIVER, 'hard_bounce']),
        );
        answer.mockResolvedValueOnce(json(404, {}));
        expect(await releaseAtLettermint(RECEIVER)).toBe('released');
    });

    it('says when Lettermint looks at a complaint first', async () => {
        answer.mockResolvedValueOnce(
            blocks(['block_1', RECEIVER, 'spam_complaint']),
        );
        answer.mockResolvedValueOnce(
            json(202, { status: 'review_ticket_created' }),
        );
        expect(await releaseAtLettermint(RECEIVER)).toBe('in_review');
    });

    it('names a fault', async () => {
        answer.mockResolvedValue(json(403, { message: RECEIVER }));
        expect(await faultOf(releaseAtLettermint(RECEIVER))).toMatchObject({
            name: 'key_refused',
        });
    });

    it('asks nothing outside in local', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(await releaseAtLettermint(RECEIVER)).toBe('held_back');
        expect(answer).not.toHaveBeenCalled();
    });
});
