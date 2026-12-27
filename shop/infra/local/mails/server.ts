import { existsSync } from 'node:fs';
import path from 'node:path';

import {
    CHAT_MESSAGES,
    type ChatKind,
    type ChatMessage,
    type MailMessage,
    type MailOrSmsKind,
    MESSAGES,
    renderMail,
    type SmsMessage,
} from '@minomarkt/emails';
import { Look, mailInLook } from '@minomarkt/emails/lib/look';
import {
    chatSamples,
    type Sample,
    type Samples,
    samples,
} from '@minomarkt/emails/samples/index';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { listPage, messagePage } from './page.ts';
import type { KeptLink, Shown, TemplateLink, Variant } from './page.ts';
import { shop } from './shop.ts';

export type Contents = {
    messages: readonly (MailMessage | SmsMessage)[];
    samples: Samples<MailOrSmsKind>;
    chatMessages: readonly ChatMessage[];
    chatSamples: Samples<ChatKind>;
    kept: string;
};

const CONTENTS: Contents = {
    messages: MESSAGES.entries,
    samples,
    chatMessages: CHAT_MESSAGES.entries,
    chatSamples,
    kept: path.resolve(import.meta.dirname, '../../../.local/messages'),
};

const buttonSchema = z.object({ text: z.string(), address: z.string() });

export const keptMessageSchema = z.object({
    channel: z.enum(MessageChannel),
    kind: z.string(),
    receiver: z.string(),
    subject: z.string().default(''),
    html: z.string().nullable().default(null),
    text: z.string(),
    buttons: z.array(buttonSchema).default([]),
    keptAt: z.iso.datetime(),
});

type KeptMessage = z.infer<typeof keptMessageSchema>;

type Template = {
    message: MailMessage | SmsMessage | ChatMessage;
    group: string;
    samples: readonly Sample[];
};

type Written = Omit<Shown, 'channel' | 'htmlAddress'> & {
    html: string | null;
};

type KeptFile = {
    file: string;
    message: KeptMessage | null;
};

function faultText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

function templatesOf(contents: Contents): Template[] {
    return [
        ...contents.messages.map((message) => ({
            message,
            group: message.group,
            samples: contents.samples[message.kind] ?? [],
        })),
        ...contents.chatMessages.map((message) => ({
            message,
            group: 'Telegram',
            samples: contents.chatSamples[message.kind] ?? [],
        })),
    ];
}

async function write(
    message: Template['message'],
    values: unknown,
): Promise<Written> {
    switch (message.channel) {
        case MessageChannel.Email: {
            const { subject, html, text } = await renderMail(
                message,
                values,
                shop,
            );
            return { subject, html, text, buttons: [] };
        }
        case MessageChannel.Sms: {
            return {
                subject: '',
                html: null,
                text: message.write(values, shop),
                buttons: [],
            };
        }
        case MessageChannel.Telegram: {
            const { text, buttons } = message.write(values, shop);
            return {
                subject: '',
                html: null,
                text,
                buttons: buttons.flat().map((button) => ({
                    text: button.text,
                    address: 'url' in button ? button.url : button.data,
                })),
            };
        }
    }
}

export async function readKept(folder: string): Promise<KeptFile[]> {
    if (!existsSync(folder)) {
        return [];
    }
    const files = (
        await Array.fromAsync(new Bun.Glob('*.json').scan(folder))
    ).toSorted();
    const kept = await Promise.all(
        files.map(async (file) => {
            const content = await Bun.file(path.resolve(folder, file)).text();
            try {
                return {
                    file,
                    message: keptMessageSchema.parse(JSON.parse(content)),
                };
            } catch {
                return { file, message: null };
            }
        }),
    );
    return kept.toSorted((first, second) =>
        (second.message?.keptAt ?? '').localeCompare(
            first.message?.keptAt ?? '',
        ),
    );
}

function addressOf(path: string, values: Record<string, string>): string {
    return `${path}?${new URLSearchParams(values)}`;
}

function page(content: string, status = 200): Response {
    return new Response(content, {
        status,
        headers: {
            'cache-control': 'no-store',
            'content-security-policy':
                "default-src 'none'; style-src 'unsafe-inline'; frame-src 'self'",
            'content-type': 'text/html; charset=utf-8',
        },
    });
}

function mail(html: string, address: URL): Response {
    const look =
        address.searchParams.get('uiterlijk') === Look.Dark
            ? Look.Dark
            : Look.Light;
    return new Response(mailInLook(html, look), {
        headers: {
            'cache-control': 'no-store',
            'content-security-policy':
                "script-src 'none'; sandbox allow-popups allow-popups-to-escape-sandbox",
            'content-type': 'text/html; charset=utf-8',
        },
    });
}

function notFound(): Response {
    return page(
        messagePage('Niet gevonden', 'Dit bericht is er niet.', []),
        404,
    );
}

function templateAddress(
    path: string,
    { channel, kind }: Template['message'],
    values: Record<string, string> = {},
): string {
    return addressOf(path, { kanaal: channel, soort: kind, ...values });
}

function templateLink({ message, group }: Template): TemplateLink {
    return {
        group,
        name: message.label,
        kind: message.kind,
        channel: message.channel,
        address: templateAddress('/sjabloon', message),
    };
}

function keptView({ file, message }: KeptFile): KeptLink {
    return {
        file,
        address: message ? addressOf('/bewaard', { bericht: file }) : null,
        subject: (message?.subject ?? '') || (message?.kind ?? '') || file,
        channel: message?.channel ?? '',
        receiver: message?.receiver ?? '',
        keptAt: message?.keptAt ?? '',
    };
}

function findTemplate(contents: Contents, address: URL): Template | undefined {
    const channel = address.searchParams.get('kanaal');
    const kind = address.searchParams.get('soort');
    return templatesOf(contents).find(
        ({ message }) => message.channel === channel && message.kind === kind,
    );
}

async function variantOf(
    message: Template['message'],
    { name, values }: Sample,
    index: number,
): Promise<Variant> {
    try {
        const { html, ...rest } = await write(message, values);
        const htmlAddress =
            html === null
                ? null
                : templateAddress('/sjabloon/e-mail', message, {
                      voorbeeld: `${index}`,
                  });
        return {
            name,
            shown: { ...rest, channel: message.channel, htmlAddress },
            fault: null,
        };
    } catch (error) {
        return { name, shown: null, fault: faultText(error) };
    }
}

async function templatePage(
    contents: Contents,
    address: URL,
): Promise<Response> {
    const template = findTemplate(contents, address);
    if (!template) {
        return notFound();
    }
    const { message } = template;
    const variants = await Promise.all(
        template.samples.map((sample, index) =>
            variantOf(message, sample, index),
        ),
    );
    return page(messagePage(message.label, message.kind, variants));
}

async function templateMail(
    contents: Contents,
    address: URL,
): Promise<Response> {
    const template = findTemplate(contents, address);
    const sample =
        template?.samples[Number(address.searchParams.get('voorbeeld'))];
    if (!template || !sample) {
        return notFound();
    }
    const { html } = await write(template.message, sample.values);
    return html === null ? notFound() : mail(html, address);
}

async function findKept(
    folder: string,
    address: URL,
): Promise<KeptMessage | null> {
    const kept = (await readKept(folder)).find(
        ({ file }) => file === address.searchParams.get('bericht'),
    );
    return kept?.message ?? null;
}

async function keptPage(folder: string, address: URL): Promise<Response> {
    const message = await findKept(folder, address);
    if (!message) {
        return notFound();
    }
    const htmlAddress =
        message.html === null
            ? null
            : addressOf('/bewaard/e-mail', {
                  bericht: address.searchParams.get('bericht') ?? '',
              });
    return page(
        messagePage(
            message.subject || message.kind,
            `${message.kind}, aan ${message.receiver}`,
            [
                {
                    name: 'Bewaard bericht',
                    shown: { ...message, htmlAddress },
                    fault: null,
                },
            ],
        ),
    );
}

async function keptMail(folder: string, address: URL): Promise<Response> {
    const message = await findKept(folder, address);
    return message?.html ? mail(message.html, address) : notFound();
}

export async function answer(
    request: Request,
    contents: Contents = CONTENTS,
): Promise<Response> {
    const address = new URL(request.url);
    switch (address.pathname) {
        case '/': {
            return page(
                listPage(
                    templatesOf(contents).map(templateLink),
                    (await readKept(contents.kept)).map(keptView),
                ),
            );
        }
        case '/sjabloon': {
            return templatePage(contents, address);
        }
        case '/sjabloon/e-mail': {
            return templateMail(contents, address);
        }
        case '/bewaard': {
            return keptPage(contents.kept, address);
        }
        case '/bewaard/e-mail': {
            return keptMail(contents.kept, address);
        }
        default: {
            return notFound();
        }
    }
}

if (import.meta.main) {
    const server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch: (request) => answer(request),
        error: (error) =>
            page(messagePage('Er ging iets mis', faultText(error), []), 500),
    });
    console.log(`Alle berichten: ${server.url}`);
}
