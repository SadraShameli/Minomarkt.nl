import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readSendFault } from '~/lib/sending';
import { getSmsStatus, postSms } from '~/modules/bird/client';

const BIRD_KEY = 'bk_eu1_invented';
const SMS = {
    from: 'Winkel',
    key: 'order:order_1:order_ready_sms',
    message: 'msg_1',
    text: 'Je bestelling is klaar.',
    to: '+31600000000',
};

type SentInit = Pick<RequestInit, 'headers' | 'method'> & { body: string };

const answer = vi.fn<(url: string, init: SentInit) => Promise<Response>>();

function problem(
    status: number,
    code: string,
    headers: Record<string, string> = {},
): Response {
    return Response.json(
        { error: { code, message: `About ${SMS.to}`, name: 'Invented' } },
        { headers, status },
    );
}

function sentKeys(): (string | null)[] {
    return answer.mock.calls.map(([, { headers }]) =>
        new Headers(headers).get('idempotency-key'),
    );
}

async function faultOf(work: Promise<unknown>) {
    const error = await work.then(
        () => null,
        (error: unknown) => error,
    );
    expect(String(error)).not.toContain(SMS.to);
    expect(String(error)).not.toContain(BIRD_KEY);
    return readSendFault(error);
}

beforeEach(() => {
    answer.mockReset();
    vi.stubGlobal('fetch', answer);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('sending an SMS', () => {
    it.each(['eu1', 'us1'])('goes to the host of %s', async (region) => {
        answer.mockResolvedValue(
            Response.json({ id: 'sms_1' }, { status: 202 }),
        );
        expect(await postSms(`bk_${region}_invented`, SMS)).toBe('sms_1');
        const url = answer.mock.calls[0]?.[0];
        const init = answer.mock.calls[0]?.[1];
        expect(url).toBe(`https://${region}.platform.bird.com/v1/sms/messages`);
        expect(JSON.parse(String(init?.body))).toEqual({
            category: 'transactional',
            from: SMS.from,
            reference: 'msg_1',
            text: SMS.text,
            to: SMS.to,
        });
        expect(new Headers(init?.headers).get('authorization')).toBe(
            `Bearer bk_${region}_invented`,
        );
        expect(sentKeys()).toEqual([SMS.key]);
    });

    it.each(['bk_ap1_invented', 'invented'])(
        'refuses the key %s without a call',
        async (key) => {
            expect(await faultOf(postSms(key, SMS))).toMatchObject({
                name: 'key_refused',
            });
            expect(answer).not.toHaveBeenCalled();
        },
    );

    it.each([
        [400, 'E01001', 'rejected'],
        [401, 'E02001', 'key_refused'],
        [402, 'E07001', 'no_credit'],
        [402, 'E07012', 'no_credit'],
        [403, 'E12138', 'key_refused'],
        [409, 'E01004', 'busy'],
        [409, 'E01005', 'key_reused'],
        [422, 'E12001', 'rejected'],
        [422, 'E12056', 'rejected'],
        [422, 'E12077', 'receiver_blocked'],
        [422, 'E12087', 'receiver_wrong'],
        [422, 'E12111', 'no_credit'],
        [425, 'E01099', 'no_answer'],
        [429, 'E01003', 'too_many'],
        [500, 'E01000', 'no_answer'],
        [503, 'E01033', 'no_answer'],
        [503, 'E12000', 'no_answer'],
    ])('names %i %s', async (status, code, name) => {
        answer.mockResolvedValue(problem(status, code));
        expect(await faultOf(postSms(BIRD_KEY, SMS))).toMatchObject({
            name,
            status,
        });
        expect(answer).toHaveBeenCalledOnce();
    });

    it('waits as long as Bird asks', async () => {
        answer.mockResolvedValue(
            problem(429, 'E01003', { 'retry-after': '7' }),
        );
        expect(await faultOf(postSms(BIRD_KEY, SMS))).toMatchObject({
            waitSeconds: 7,
        });
    });

    it.each([
        [
            'no connection',
            async () => {
                throw new Error(SMS.to);
            },
        ],
        ['a page', async () => new Response('<html>', { status: 502 })],
        ['a yes without a number', async () => Response.json({})],
    ])('calls %s no answer', async (_name, give) => {
        answer.mockImplementation(give);
        expect(await faultOf(postSms(BIRD_KEY, SMS))).toMatchObject({
            mayBeSent: true,
            name: 'no_answer',
        });
    });
});

describe('a refusal that Bird repeats from its memory', () => {
    const REPLAY = { 'idempotency-replay': 'true' };

    it('gets the next key when the reason can be over', async () => {
        answer.mockResolvedValueOnce(problem(402, 'E07001', REPLAY));
        answer.mockResolvedValueOnce(
            Response.json({ id: 'sms_2' }, { status: 202 }),
        );
        expect(await postSms(BIRD_KEY, SMS)).toBe('sms_2');
        expect(sentKeys()).toEqual([SMS.key, `${SMS.key}#2`]);
    });

    it('stays refused when the number is wrong', async () => {
        answer.mockResolvedValue(problem(422, 'E12087', REPLAY));
        expect(await faultOf(postSms(BIRD_KEY, SMS))).toMatchObject({
            name: 'receiver_wrong',
        });
        expect(answer).toHaveBeenCalledOnce();
    });

    it('stops after six keys', async () => {
        answer.mockImplementation(async () => problem(402, 'E07001', REPLAY));
        expect(await faultOf(postSms(BIRD_KEY, SMS))).toMatchObject({
            name: 'no_credit',
        });
        expect(new Set(sentKeys()).size).toBe(6);
    });
});

describe('the state of an SMS', () => {
    it('is asked by its number', async () => {
        answer.mockResolvedValue(Response.json({ status: 'sent' }));
        expect(await getSmsStatus(BIRD_KEY, 'sms/1')).toBe('sent');
        expect(answer.mock.calls[0]?.[0]).toBe(
            'https://eu1.platform.bird.com/v1/sms/messages/sms%2F1',
        );
    });

    it('is no answer when Bird says something new', async () => {
        answer.mockResolvedValue(Response.json({ status: 'invented' }));
        expect(await faultOf(getSmsStatus(BIRD_KEY, 'sms_1'))).toMatchObject({
            name: 'no_answer',
        });
    });

    it('names a refusal', async () => {
        answer.mockResolvedValue(problem(401, 'E02001'));
        expect(await faultOf(getSmsStatus(BIRD_KEY, 'sms_1'))).toMatchObject({
            name: 'key_refused',
        });
    });
});
