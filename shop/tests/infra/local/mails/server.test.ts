import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { answer } from '../../../../infra/local/mails/server.ts';
import type { Folders } from '../../../../infra/local/mails/server.ts';

let root: string;
let folders: Folders;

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
    folders = { emails: join(root, 'emails'), kept: join(root, 'kept') };
});

afterEach(() => {
    rmSync(root, { recursive: true });
});

async function read(address: string) {
    const response = await answer(
        new Request(new URL(address, 'http://127.0.0.1')),
        folders,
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

async function writeTemplates() {
    await Bun.write(
        join(folders.emails, 'messages/orders/order-ready.ts'),
        `export const orderReady = {
            kind: 'order_ready',
            label: 'Klaar om op te halen',
            channels: ['email', 'sms'],
        };`,
    );
    await Bun.write(
        join(folders.emails, 'render.tsx'),
        `export function renderMessage(message, values, channel) {
            return {
                subject: message.kind,
                html: channel === 'email' ? '<p>' + values.name + '</p>' : null,
                text: 'Dag ' + values.name,
            };
        }`,
    );
    await Bun.write(
        join(folders.emails, 'samples/index.ts'),
        `export const samples = {
            order_ready: [{ name: 'Gewoon', values: { name: 'Noor' } }],
        };`,
    );
}

describe('the list', () => {
    it('is empty without an error when there are no folders', async () => {
        const { status, text } = await read('/');
        expect(status).toBe(200);
        expect(text).toContain('Er zijn nog geen berichten gemaakt.');
        expect(text).toContain('heeft nog niets bewaard');
    });

    it('shows a new template without a change', async () => {
        await writeTemplates();
        await Bun.write(
            join(folders.emails, 'messages/sms/new-text.ts'),
            `export const newText = {
                kind: 'new_text',
                label: 'Nieuwe tekst',
                channels: ['sms'],
            };`,
        );
        const { text } = await read('/');
        expect(text).toContain('Klaar om op te halen');
        expect(text).toContain('Nieuwe tekst');
    });

    it('names a template that cannot be read and shows the others', async () => {
        await writeTemplates();
        await Bun.write(
            join(folders.emails, 'messages/broken.ts'),
            "throw new Error('kapot sjabloon');",
        );
        const { status, text } = await read('/');
        expect(status).toBe(200);
        expect(text).toContain('kapot sjabloon');
        expect(text).toContain('Klaar om op te halen');
    });

    it('finds templates in a list and in a record', async () => {
        await Bun.write(
            join(folders.emails, 'chat/general.ts'),
            `const make = (kind) => ({
                kind,
                label: 'Melding ' + kind,
                channels: ['telegram'],
            });
            export const list = [make('stock_low'), make('stock_out')];
            export const record = { late: make('late_payment') };`,
        );
        const { text } = await read('/');
        expect(text).toContain('Melding stock_low');
        expect(text).toContain('Melding stock_out');
        expect(text).toContain('Melding late_payment');
    });

    it('names a template with a missing field next to the good ones', async () => {
        await Bun.write(
            join(folders.emails, 'chat/general.ts'),
            `export const alerts = [
                { kind: 'stock_low', channels: ['telegram'] },
                { kind: 'stock_out', label: 'Op', channels: ['telegram'] },
            ];`,
        );
        const { text } = await read('/');
        expect(text).toContain('Niet alles in dit bestand');
        expect(text).toContain('alerts.0');
        expect(text).toContain('stock_out');
    });

    it('names a kept message that cannot be read', async () => {
        await Bun.write(join(folders.kept, 'broken.json'), '{');
        const { text } = await read('/');
        expect(text).toContain('broken.json');
        expect(text).toContain('kan niet worden gelezen');
    });
});

describe('a template', () => {
    it('is shown wide, on a phone, light, dark and as text', async () => {
        await writeTemplates();
        const list = await read('/');
        const { text } = await read(linkIn(list.text, '/sjabloon'));
        expect(text.match(/<iframe/g)).toHaveLength(4);
        expect(text).toContain('class="wide"');
        expect(text).toContain('class="phone"');
        expect(text).toContain('uiterlijk=donker');
        expect(text).toContain('<pre>Dag Noor</pre>');
        expect(text).toContain('8 tekens, 1 sms');
        const mail = await read(linkIn(text, '/sjabloon/e-mail'));
        expect(mail.text).toContain('<p>Noor</p>');
    });

    it('says that it has no example', async () => {
        await writeTemplates();
        rmSync(join(folders.emails, 'samples'), { recursive: true });
        const list = await read('/');
        const { text } = await read(linkIn(list.text, '/sjabloon'));
        expect(text).toContain('heeft nog geen voorbeeld');
    });

    it('shows the fixed texts of Telegram', async () => {
        await Bun.write(
            join(folders.emails, 'chat/problems.ts'),
            "export const problems = { busy: 'Probeer het zo nog eens.' };",
        );
        const list = await read('/');
        const { text } = await read(linkIn(list.text, '/teksten'));
        expect(text).toContain('problems.busy');
        expect(text).toContain('Probeer het zo nog eens.');
    });
});

describe('a kept message', () => {
    it('opens with its links and without scripts', async () => {
        await Bun.write(join(folders.kept, 'one.json'), JSON.stringify(kept));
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
            join(folders.kept, 'one.json'),
            JSON.stringify({ ...kept, html: null, text: '<script>1</script>' }),
        );
        const list = await read('/');
        const { text } = await read(linkIn(list.text, '/bewaard'));
        expect(text).not.toContain('<script>');
    });
});
