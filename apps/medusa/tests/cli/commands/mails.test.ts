import { MESSAGES } from '@minomarkt/emails';
import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import {
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

interface SentMail {
    readonly content: { readonly html: string; readonly subject: string };
    readonly template: string;
    readonly to: string;
}

const calls = vi.hoisted(() => ({
    key: vi.fn(),
    order: vi.fn(),
    record: vi.fn(),
    send: vi.fn<(mail: SentMail) => Promise<{ id: string }>>(),
    settings: vi.fn(),
    shop: vi.fn(),
    sms: vi.fn(),
    wait: vi.fn(),
    writeFile: vi.fn(),
    writeLog: vi.fn(),
}));

vi.mock('node:fs/promises', async (original) => ({
    ...(await original<object>()),
    mkdtemp: async () => '/invented/mails',
    writeFile: calls.writeFile,
}));
vi.mock('node:timers/promises', async (original) => ({
    ...(await original<object>()),
    setTimeout: calls.wait,
}));
vi.mock('~/environment', () => ({
    readEnvironment: () => ({ EMAIL_FROM: 'mail@example.test' }),
}));
vi.mock('~/modules/lettermint/service', () => ({
    LettermintService: class {
        public send = calls.send;
    },
}));
vi.mock('~/modules/bird/service', () => ({
    BirdService: class {
        public send = calls.sms;
    },
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readKey: calls.key,
    readSettings: calls.settings,
}));
vi.mock('~/workflows/messages/shop-details', () => ({
    readShopDetails: calls.shop,
}));
vi.mock('~/workflows/orders/read/customer-order', () => ({
    readCustomerOrder: calls.order,
}));
vi.mock('~/workflows/staff-orders/read/find-record', () => ({
    findRecord: calls.record,
}));

const SHOP = {
    address: {
        city: 'Voorbeeldstad',
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    dashboardUrl: 'https://dashboard.example.test',
    email: 'winkel@example.test',
    kvk: '00000000',
    logoUrl: null,
    name: 'Voorbeeldwinkel',
    phone: '+31200000000',
    siteUrl: 'https://example.test',
};
const TO = 'cook@example.test';
const TIME_FOR_EVERY_MAIL = 60_000;
const HELD_BACK = new Error(
    'send-fault:{"name":"held_back","status":null,"waitSeconds":null}',
);

const Rows = z.array(
    z.object({ kanaal: z.string(), nummer: z.string(), soort: z.string() }),
);

async function listed() {
    return Rows.parse(await runForRows('mails', 'list'));
}

function send(...flags: string[]) {
    return runCli('mails', 'send', '--to', TO, '--confirm', ...flags);
}

function sendSms(...flags: string[]) {
    return runCli(
        'mails',
        'sms',
        '--to',
        '06 12345678',
        ...OWNER_CONFIRMS,
        ...flags,
    );
}

function sentMails() {
    return calls.send.mock.calls.map(([mail]) => mail);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SHOP_MODE', 'live');
    registerStaff();
    calls.send.mockResolvedValue({ id: 'mail_1' });
    calls.key.mockResolvedValue({ ok: true, value: 'invented' });
    calls.settings.mockResolvedValue({ smsEnabled: true });
    calls.shop.mockResolvedValue(SHOP);
    calls.sms.mockResolvedValue({ id: 'sms_1' });
});

describe('mails list', () => {
    it('holds every mail and SMS of the registry', async () => {
        const kinds = new Set((await listed()).map(({ soort }) => soort));
        expect(kinds).toEqual(
            new Set(MESSAGES.entries.map(({ kind }) => kind)),
        );
    });
});

describe('mails send', () => {
    it(
        'sends each mail to one address, one per second',
        async () => {
            await send('--to', TO.toUpperCase());
            const wanted = (await listed()).filter(
                ({ kanaal }) => kanaal === MessageChannel.Email,
            );
            const sent = sentMails();
            expect(sent.map(({ template }) => template)).toEqual(
                wanted.map(({ soort }) => soort),
            );
            for (const [index, { content, to }] of sent.entries()) {
                expect(to).toBe(TO);
                expect(content.subject.startsWith('[Test ')).toBe(true);
                expect(content.subject).toContain(wanted[index]?.nummer);
            }
            expect(calls.wait).toHaveBeenCalledTimes(sent.length - 1);
        },
        TIME_FOR_EVERY_MAIL,
    );

    it('sends only the asked kinds', async () => {
        await send(
            '--only',
            `${MessageKind.OrderReady}, ${MessageKind.ReviewRequest}`,
        );
        expect(new Set(sentMails().map(({ template }) => template))).toEqual(
            new Set([MessageKind.OrderReady, MessageKind.ReviewRequest]),
        );
    });

    it('takes the dishes of an order, never its customer', async () => {
        const { samples } = await import('@minomarkt/emails/samples/index');
        const [sample] = samples[MessageKind.OrderDetails] ?? [];
        const { order } = sample?.values as {
            order: { lines: { name: string }[] };
        };
        calls.record.mockResolvedValue({ order_id: 'order_1' });
        calls.order.mockResolvedValue({
            ...order,
            contact: { firstName: 'Echte', lastName: 'Klant' },
            lines: order.lines.map((line) => ({
                ...line,
                name: 'Pizza Bestelling',
            })),
        });
        await send('--only', MessageKind.OrderDetails, '--order', '1042');
        const [mail] = sentMails();
        expect(mail?.content.html).toContain('Pizza Bestelling');
        expect(mail?.content.html).not.toContain('Echte');
    });

    it.each([
        ['somebody who is not staff', ['--to', 'gast@example.test']],
        ['a name that does not exist', ['--only', 'verzonnen']],
        ['an SMS', ['--only', MessageKind.OrderReadySms]],
    ])('refuses %s', async (_name, flags) => {
        expect((await send(...flags)).exitCode).toBe(1);
        expect(calls.send).not.toHaveBeenCalled();
    });

    it('sends nothing without --confirm or with --dry-run', async () => {
        expect((await runCli('mails', 'send', '--to', TO)).exitCode).toBe(1);
        expect((await send('--dry-run')).exitCode).toBe(0);
        expect(calls.send).not.toHaveBeenCalled();
    });

    it('stops at a mail that is refused', async () => {
        calls.send.mockRejectedValue(HELD_BACK);
        const { exitCode, output } = await send();
        expect(exitCode).toBe(1);
        expect(output).toContain('niet live');
        expect(calls.send).toHaveBeenCalledOnce();
    });
});

describe('mails sms', () => {
    it('sends one SMS and logs who did it, never the number', async () => {
        await sendSms('--only', MessageKind.OrderNoteSms);
        expect(calls.sms).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({
                content: {
                    text: expect.stringMatching(/^\[Test\] /) as unknown,
                },
                template: MessageKind.OrderNoteSms,
                to: '+31612345678',
            }),
        );
        expect(JSON.stringify(calls.writeLog.mock.calls)).not.toContain(
            '612345678',
        );
        expect(calls.writeLog).toHaveBeenCalledOnce();
    });

    it('sends nothing with --dry-run', async () => {
        expect((await sendSms('--dry-run')).output).toContain('[Test]');
        expect(calls.sms).not.toHaveBeenCalled();
    });

    it('says why it did not go', async () => {
        calls.sms.mockRejectedValue(HELD_BACK);
        expect((await sendSms()).output).toContain('niet live');
        calls.settings.mockResolvedValue({ smsEnabled: false });
        expect((await sendSms()).output).toContain('staat uit');
        calls.settings.mockResolvedValue({ smsEnabled: true });
        calls.key.mockResolvedValue({ ok: false, reason: 'missing' });
        const { exitCode, output } = await sendSms();
        expect(exitCode).toBe(1);
        expect(output).toContain('Bird-sleutel ontbreekt');
    });

    it.each([
        ['--to', '12', '--to'],
        ['--only', MessageKind.OrderReady, 'bestaat niet'],
    ])('refuses %s %s', async (flag, value, fault) => {
        const { exitCode, output } = await sendSms(flag, value);
        expect(exitCode).toBe(1);
        expect(output).toContain(fault);
        expect(calls.sms).not.toHaveBeenCalled();
    });
});

describe('mails export', () => {
    it(
        'writes each mail light, dark and as text',
        async () => {
            await runCli('mails', 'export');
            const files = calls.writeFile.mock.calls.map(([file]) =>
                String(file),
            );
            const rows = await listed();
            const isMail = ({ kanaal }: (typeof rows)[number]) =>
                kanaal === MessageChannel.Email;
            expect(files).toHaveLength(
                rows.reduce((sum, row) => sum + (isMail(row) ? 3 : 1), 0),
            );
            expect(
                files.filter((file) => file.endsWith('.donker.html')),
            ).toHaveLength(rows.filter(isMail).length);
        },
        TIME_FOR_EVERY_MAIL,
    );
});
