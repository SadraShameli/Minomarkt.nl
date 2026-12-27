import { MESSAGES } from '@minomarkt/emails';
import { samples } from '@minomarkt/emails/samples/index';
import { matching } from '@minomarkt/medusa/tests/matching';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { sendTestMail } from '~/workflows/messages/test-mail';

const { fetchPicture, send } = vi.hoisted(() => ({
    fetchPicture: vi.fn(),
    send: vi.fn(),
}));

vi.mock('~/environment', () => ({
    readEnvironment: () => ({
        SITE_ADDRESS: 'https://shop.example.test',
        SITE_URL: 'http://site.example.test:3000',
    }),
}));
vi.mock('~/modules/lettermint/service', () => ({
    LettermintService: class {
        public send = send;
    },
}));

const SHOP = {
    address: {
        city: 'Voorbeeldstad',
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    dashboardUrl: 'https://dashboard.example.test',
    email: 'winkel@example.test',
    kvk: '',
    logoUrl: 'https://shop.example.test/mail/logo.png',
    name: 'Voorbeeldwinkel',
    phone: '',
    siteUrl: 'https://shop.example.test',
};

function sendOne(): Promise<string> {
    const message = MESSAGES.find(MessageKind.OrderDetails);
    if (message.channel !== MessageChannel.Email) {
        throw new Error('This is a mail.');
    }
    const values = samples[MessageKind.OrderDetails]?.[0]?.values;
    return sendTestMail(
        { message, number: '07', values },
        SHOP,
        'kok@example.test',
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchPicture);
    fetchPicture.mockImplementation(async ({ pathname }: URL) =>
        pathname === '/mail/logo.png'
            ? new Response('invented', {
                  headers: { 'content-type': 'image/png' },
              })
            : new Response(null, { status: 404 }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

it('takes the pictures along from a shop nobody can open', async () => {
    vi.stubEnv('SHOP_MODE', 'local');
    expect(await sendOne()).toMatch(/^\[Test 07\] /);
    const [[{ content }]] = send.mock.calls as [
        [{ content: { attachments: object[]; html: string } }],
    ];
    expect(content.attachments).toMatchObject([
        { content: Buffer.from('invented').toString('base64') },
    ]);
    expect(content.html).toContain('src="cid:foto-1@test-mail"');
    expect(String(fetchPicture.mock.calls[0]?.[0])).toBe(
        'http://site.example.test:3000/mail/logo.png',
    );
});

it('links to the pictures of a live shop', async () => {
    vi.stubEnv('SHOP_MODE', 'live');
    await sendOne();
    expect(fetchPicture).not.toHaveBeenCalled();
    expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
            content: matching(
                expect.not.objectContaining({
                    attachments: matching(expect.anything()),
                }),
            ),
        }),
    );
});
