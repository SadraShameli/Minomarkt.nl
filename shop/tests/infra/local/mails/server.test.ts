import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
    ChatAudience,
    defineChatMessage,
    defineMessage,
    MessageGroup,
} from '@minomarkt/emails';
import {
    AlertKind,
    ChatTopic,
    MessageChannel,
    MessageKind,
} from '@minomarkt/shared/values/message-kinds';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { answer } from '../../../../infra/local/mails/server.ts';
import type { Contents } from '../../../../infra/local/mails/server.ts';
import { settings } from '../../../../infra/start-data/data/settings.ts';

let root: string;
let contents: Contents;

const values = z.object({ name: z.string() });

const cancelledMail = defineMessage({
    kind: MessageKind.OrderCancelled,
    channel: MessageChannel.Email,
    group: MessageGroup.Orders,
    label: 'Geannuleerd',
    startsOn: true,
    values,
    subject: (_, shop) => `Geannuleerd bij ${shop.name}`,
    body: ({ name }) => createElement('p', null, `Dag ${name}`),
    isStillUseful: () => true,
});

const readySms = defineMessage({
    kind: MessageKind.OrderReadySms,
    channel: MessageChannel.Sms,
    group: MessageGroup.Sms,
    label: 'Klaar om op te halen',
    startsOn: true,
    values,
    text: ({ name }) => `Dag ${name}`,
    isStillUseful: () => true,
});

const cancelledAlert = defineChatMessage({
    kind: AlertKind.OrderCancelled,
    label: 'Melding van annulering',
    startsOn: true,
    topic: ChatTopic.Orders,
    audience: ChatAudience.Everyone,
    isSilent: false,
    isProtected: false,
    values,
    text: ({ name }) => `${name} heeft geannuleerd`,
    buttons: (_, { dashboardUrl }) => [
        [{ text: 'Open het dashboard', url: dashboardUrl }],
        [{ text: 'Gezien', data: 'seen:1' }],
    ],
    isStillUseful: () => true,
});

const kept = {
    channel: 'email',
    kind: 'sign_in_link',
    receiver: 'noor@example.test',
    subject: 'Je inloglink',
    html: '<html><head></head><body><a href="https://shop.example.test/in?a=1">Inloggen</a></body></html>',
    text: 'Inloggen: https://shop.example.test/in?a=1',
    keptAt: '2027-01-09T12:00:00.000Z',
};

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mails-'));
    contents = {
        messages: [],
        samples: {},
        chatMessages: [],
        chatSamples: {},
        kept: join(root, 'kept'),
    };
});

afterEach(() => {
    rmSync(root, { recursive: true });
});

async function read(address: string) {
    const response = await answer(
        new Request(new URL(address, 'http://127.0.0.1')),
        contents,
    );
    return { status: response.status, text: await response.text(), response };
}

function linkIn(html: string, start: string): string {
    const found = new RegExp(`(?:href|src)="(${start}\\?[^"]+)"`).exec(html);
    if (!found?.[1]) {
        throw new Error(`No link to ${start}`);
    }
    return found[1].replaceAll('&amp;', '&');
}

function fillContents() {
    contents = {
        ...contents,
        messages: [cancelledMail, readySms],
        samples: {
            order_cancelled: [{ name: 'Gewoon', values: { name: 'Noor' } }],
            order_ready_sms: [{ name: 'Gewoon', values: { name: 'Noor' } }],
        },
        chatMessages: [cancelledAlert],
        chatSamples: {
            order_cancelled: [{ name: 'Gewoon', values: { name: 'Sam' } }],
        },
    };
}

describe('the list', () => {
    it('is empty without an error when there is nothing', async () => {
        const { status, text } = await read('/');
        expect(status).toBe(200);
        expect(text).toContain('Er zijn nog geen berichten gemaakt.');
        expect(text).toContain('heeft nog niets bewaard');
    });

    it('shows every entry of both registries', async () => {
        fillContents();
        const { text } = await read('/');
        expect(text.match(/href="\/sjabloon\?/g)).toHaveLength(3);
        expect(text).toContain('Geannuleerd');
        expect(text).toContain('Klaar om op te halen');
        expect(text).toContain('Melding van annulering');
    });

    it('names a kept message that cannot be read', async () => {
        await Bun.write(join(contents.kept, 'broken.json'), '{');
        const { text } = await read('/');
        expect(text).toContain('broken.json');
        expect(text).toContain('kan niet worden gelezen');
    });
});

describe('a message', () => {
    it('is shown as a mail wide, on a phone, light, dark and as text', async () => {
        fillContents();
        const { text } = await read(
            '/sjabloon?kanaal=email&soort=order_cancelled',
        );
        expect(text.match(/<iframe/g)).toHaveLength(4);
        expect(text).toContain('class="wide"');
        expect(text).toContain('class="phone"');
        expect(text).toContain('uiterlijk=donker');
        expect(text).toContain('<pre>Dag Noor</pre>');
        expect(text).toContain(`Geannuleerd bij ${settings.company.name}`);
        const mail = await read(linkIn(text, '/sjabloon/e-mail'));
        expect(mail.text).toContain('<p>Dag Noor</p>');
    });

    it('is shown as an SMS with its length', async () => {
        fillContents();
        const { text } = await read(
            '/sjabloon?kanaal=sms&soort=order_ready_sms',
        );
        expect(text).toContain('<pre>Dag Noor</pre>');
        expect(text).toContain('8 tekens, 1 sms');
    });

    it('is shown for Telegram, also with the kind of a mail', async () => {
        fillContents();
        const { text } = await read(
            '/sjabloon?kanaal=telegram&soort=order_cancelled',
        );
        expect(text).toContain('<pre>Sam heeft geannuleerd</pre>');
        expect(text).toContain('Open het dashboard</a>');
        expect(text).toContain('seen:1');
        expect(text).not.toContain('<iframe');
    });

    it('says that it has no example', async () => {
        contents = { ...contents, messages: [readySms] };
        const { text } = await read(
            '/sjabloon?kanaal=sms&soort=order_ready_sms',
        );
        expect(text).toContain('heeft nog geen voorbeeld');
    });

    it('names a wrong example and shows the others', async () => {
        contents = {
            ...contents,
            messages: [readySms],
            samples: {
                order_ready_sms: [
                    { name: 'Kapot', values: {} },
                    { name: 'Gewoon', values: { name: 'Noor' } },
                ],
            },
        };
        const { status, text } = await read(
            '/sjabloon?kanaal=sms&soort=order_ready_sms',
        );
        expect(status).toBe(200);
        expect(text).toContain('Dit voorbeeld kan niet worden getoond.');
        expect(text).toContain('<pre>Dag Noor</pre>');
    });

    it('is not found with an unknown kind or channel', async () => {
        fillContents();
        for (const query of [
            'kanaal=email&soort=unknown',
            'kanaal=telegram&soort=order_ready_sms',
        ]) {
            expect((await read(`/sjabloon?${query}`)).status).toBe(404);
        }
    });
});

describe('a kept message', () => {
    it('opens with its links and without scripts', async () => {
        await Bun.write(join(contents.kept, 'one.json'), JSON.stringify(kept));
        const list = await read('/');
        const message = await read(linkIn(list.text, '/bewaard'));
        expect(message.text).toContain('noor@example.test');
        const mail = await read(linkIn(message.text, '/bewaard/e-mail'));
        expect(mail.text).toContain('href="https://shop.example.test/in?a=1"');
        expect(mail.text).toContain('<base target="_blank">');
        expect(mail.response.headers.get('content-security-policy')).toContain(
            "script-src 'none'",
        );
    });

    it('cannot open a file outside its folder', async () => {
        await Bun.write(join(root, 'secret.json'), JSON.stringify(kept));
        const { status } = await read('/bewaard?bericht=../secret.json');
        expect(status).toBe(404);
    });

    it('never runs what stands in its text', async () => {
        await Bun.write(
            join(contents.kept, 'one.json'),
            JSON.stringify({ ...kept, html: null, text: '<script>1</script>' }),
        );
        const list = await read('/');
        const { text } = await read(linkIn(list.text, '/bewaard'));
        expect(text).not.toContain('<script>');
    });
});
