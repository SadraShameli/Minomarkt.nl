import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BrevoResult, ContactStanding } from '~/lib/brevo/answers';
import { connectBrevo, isNewsletterOn, openBrevo } from '~/lib/brevo/client';

const { keepMessage, readKey, readSettings } = vi.hoisted(() => ({
    keepMessage: vi.fn(),
    readKey: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/lib/kept-message', () => ({ keepMessage }));
vi.mock('~/modules/system/settings/read', () => ({
    readKey,
    readSettings,
}));

const EMAIL = 'gast@example.test';
const SETUP = { enabled: true, key: 'invented', listId: 7, templateId: 3 };
const SETTINGS = {
    brevoListId: '7',
    brevoTemplateId: '3',
    enabled: true,
    provider: 'brevo',
};

const send = vi.fn<typeof fetch>();

function answerWith(status: number, body?: unknown): void {
    send.mockResolvedValueOnce(
        new Response(body === undefined ? null : JSON.stringify(body), {
            headers: { 'content-type': 'application/json' },
            status,
        }),
    );
}

function sentBody(call = 0): unknown {
    return JSON.parse(String(send.mock.calls[call]?.[1]?.body));
}

beforeEach(() => {
    keepMessage.mockReset();
    send.mockReset();
    vi.stubGlobal('fetch', send);
    readSettings.mockReset().mockResolvedValue(SETTINGS);
    readKey.mockReset().mockResolvedValue({ ok: true, value: 'invented' });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('opening Brevo', () => {
    it.each(['local', 'test'])(
        'lets nothing leave and reads no key in %s',
        async (mode) => {
            vi.stubEnv('SHOP_MODE', mode);
            const brevo = await openBrevo();
            expect(await brevo?.invite({ email: EMAIL }, '')).toEqual({
                result: BrevoResult.Invited,
                status: 201,
                waitSeconds: null,
            });
            expect(keepMessage).toHaveBeenCalledTimes(mode === 'local' ? 1 : 0);
            expect(readKey).not.toHaveBeenCalled();
            expect(send).not.toHaveBeenCalled();
        },
    );

    it('shows every kind of answer with a pretend address', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        const brevo = await openBrevo();
        const standings = await Promise.all(
            ['subscribed', 'unsubscribed+1', 'gast', 'silent', 'refused'].map(
                (name) => brevo?.readStanding(`${name}@example.test`),
            ),
        );
        expect(
            standings.map((standing) =>
                standing?.ok ? standing.value : standing?.answer.result,
            ),
        ).toEqual([
            ContactStanding.Subscribed,
            ContactStanding.Unsubscribed,
            ContactStanding.Unknown,
            BrevoResult.TryAgain,
            BrevoResult.Refused,
        ]);
    });

    it('gives nothing live without a key or a list', async () => {
        vi.stubEnv('SHOP_MODE', 'live');
        readSettings.mockResolvedValueOnce({ ...SETTINGS, brevoListId: '' });
        expect(await openBrevo()).toBeNull();
        readKey.mockResolvedValueOnce({ ok: false, reason: 'missing' });
        expect(await openBrevo()).toBeNull();
    });

    it('stays closed when another provider was chosen', async () => {
        vi.stubEnv('SHOP_MODE', 'live');
        readSettings.mockResolvedValueOnce({ ...SETTINGS, provider: 'other' });
        expect(await openBrevo()).toBeNull();
    });

    it('knows whether the newsletter is on', async () => {
        expect(await isNewsletterOn()).toBe(true);
        readSettings.mockResolvedValueOnce({ ...SETTINGS, enabled: false });
        expect(await isNewsletterOn()).toBe(false);
    });

    it.each([
        [SETTINGS, true],
        [{ ...SETTINGS, enabled: false }, false],
        [{ ...SETTINGS, brevoTemplateId: '' }, false],
    ])('may invite live with %j: %s', async (settings, canInvite) => {
        vi.stubEnv('SHOP_MODE', 'live');
        readSettings.mockResolvedValueOnce(settings);
        expect(await openBrevo()).toMatchObject({ canInvite, list: '7' });
    });
});

describe('a call to Brevo', () => {
    const brevo = connectBrevo(SETUP);

    it.each([
        [{ emailBlacklisted: false, listIds: [7] }, ContactStanding.Subscribed],
        [
            { emailBlacklisted: true, listIds: [7] },
            ContactStanding.Unsubscribed,
        ],
        [
            { emailBlacklisted: false, listIds: [8] },
            ContactStanding.Unsubscribed,
        ],
    ])('reads %j as %s', async (contact, value) => {
        answerWith(200, contact);
        expect(await brevo.readStanding(EMAIL)).toEqual({ ok: true, value });
        expect(String(send.mock.calls[0]?.[0])).toContain(
            'gast%40example.test',
        );
    });

    it('knows an unknown address from a fault', async () => {
        answerWith(404, { message: 'Contact does not exist' });
        expect(await brevo.readStanding(EMAIL)).toEqual({
            ok: true,
            value: ContactStanding.Unknown,
        });
        answerWith(200, { listIds: 'other' });
        expect(await brevo.readStanding(EMAIL)).toMatchObject({
            answer: { result: BrevoResult.TryAgain },
            ok: false,
        });
    });

    it('invites with list, template and the way back', async () => {
        answerWith(201, {});
        const answer = await brevo.invite(
            { email: EMAIL },
            'https://example.test/?mino_nieuwsbrief=invented',
        );
        expect(answer.result).toBe(BrevoResult.Invited);
        expect(sentBody()).toEqual({
            email: EMAIL,
            includeListIds: [7],
            redirectionUrl: 'https://example.test/?mino_nieuwsbrief=invented',
            templateId: 3,
        });
    });

    it('asks once when Brevo is full, busy or silent', async () => {
        answerWith(500);
        expect((await brevo.invite({ email: EMAIL }, '')).result).toBe(
            BrevoResult.TryAgain,
        );
        send.mockRejectedValueOnce(new Error('Connection closed'));
        expect(await brevo.addToList({ email: EMAIL })).toEqual({
            result: BrevoResult.TryAgain,
            status: null,
            waitSeconds: null,
        });
        expect(send).toHaveBeenCalledTimes(2);
    });

    it('puts a contact on the list and takes a block away', async () => {
        answerWith(201, { id: 1 });
        await brevo.addToList({ email: EMAIL, firstName: 'Invented' });
        expect(sentBody()).toEqual({
            attributes: { FIRSTNAME: 'Invented' },
            email: EMAIL,
            emailBlacklisted: false,
            listIds: [7],
            updateEnabled: true,
        });
    });

    it('sends the last order and the number of orders', async () => {
        answerWith(204);
        await brevo.updateContact({
            email: EMAIL,
            firstName: '',
            lastOrderDay: '2027-01-09',
            orderCount: 4,
        });
        expect(sentBody()).toEqual({
            attributes: { LAST_ORDER_AT: '2027-01-09', ORDER_COUNT: 4 },
        });
    });

    it('is done when a contact to change or remove is not there', async () => {
        answerWith(404, { message: 'Contact does not exist' });
        const changed = await brevo.updateContact({
            email: EMAIL,
            orderCount: 1,
        });
        answerWith(404, { message: 'Contact does not exist' });
        const forgotten = await brevo.forget(EMAIL);
        expect([changed.result, forgotten.result]).toEqual([
            BrevoResult.Accepted,
            BrevoResult.Accepted,
        ]);
    });

    it('is refused when the list is not there', async () => {
        answerWith(404, { message: 'List ID not found' });
        expect((await brevo.removeFromList(EMAIL)).result).toBe(
            BrevoResult.Refused,
        );
    });

    it.each([
        [[8], BrevoResult.Accepted],
        [[7], BrevoResult.Refused],
    ])(
        'looks at the contact after a refused removal, lists %j: %s',
        async (listIds, result) => {
            answerWith(400, { code: 'invalid_parameter', message: 'No' });
            answerWith(200, { emailBlacklisted: false, listIds });
            expect((await brevo.removeFromList(EMAIL)).result).toBe(result);
        },
    );

    it('makes a template, changes it and checks it', async () => {
        const template = {
            html: '<a href="{{ params.DOIurl }}">Bevestigen</a>',
            name: 'Invented template',
            sender: { email: 'shop@example.test', name: 'Invented Shop' },
            subject: 'Bevestig je aanmelding',
            tag: 'optin',
        };
        answerWith(201, { id: 12 });
        expect(await brevo.saveTemplate(null, template)).toEqual({
            ok: true,
            value: 12,
        });
        answerWith(204);
        expect(await brevo.saveTemplate(12, template)).toEqual({
            ok: true,
            value: 12,
        });
        answerWith(200, { doiTemplate: false, isActive: true });
        expect(await brevo.isInviteTemplate(12)).toEqual({
            ok: true,
            value: false,
        });
    });
});
