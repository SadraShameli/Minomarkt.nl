import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { z } from 'zod';

import { listPage, Look, mailInLook, messagePage } from './page.ts';
import type { KeptLink, Shown, TemplateFileView, Variant } from './page.ts';

export type Folders = {
    emails: string;
    kept: string;
};

const SHOP = resolve(import.meta.dirname, '../../..');

const FOLDERS: Folders = {
    emails: resolve(SHOP, 'packages/emails/src'),
    kept: resolve(SHOP, '.local/messages'),
};

const NO_TEMPLATES = new Set(['messages/ended.ts']);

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

const definitionSchema = z.object({
    kind: z.string(),
    label: z.string(),
    channels: z.array(z.enum(MessageChannel)),
});

type Definition = z.infer<typeof definitionSchema>;

const namedKindSchema = z.object({ kind: z.string() });
const groupSchema = z.union([
    z.array(z.unknown()),
    z.record(z.string(), z.unknown()),
]);

const sampleSchema = z.record(
    z.string(),
    z.array(z.object({ name: z.string(), values: z.unknown() })),
);

const renderedSchema = z.object({
    subject: z.string().default(''),
    html: z.string().nullable().default(null),
    text: z.string(),
    buttons: z.array(buttonSchema).default([]),
});

type Rendered = z.infer<typeof renderedSchema>;

type Render = (
    message: unknown,
    values: unknown,
    channel: MessageChannel,
) => unknown;

const renderSchema = z.object({
    renderMessage: z.custom<Render>((value) => typeof value === 'function'),
});

type Template = {
    file: string;
    message: unknown;
    definition: Definition;
};

type TemplateFile = {
    file: string;
    templates: readonly Template[];
    texts: readonly { name: string; text: string }[];
    fault: string | null;
};

type KeptFile = {
    file: string;
    message: KeptMessage | null;
};

function faultText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

async function open(path: string): Promise<Record<string, unknown>> {
    return z.record(z.string(), z.unknown()).parse({ ...(await import(path)) });
}

async function filesIn(folder: string, pattern: string): Promise<string[]> {
    if (!existsSync(folder)) {
        return [];
    }
    return (await Array.fromAsync(new Bun.Glob(pattern).scan(folder))).sort();
}

function textsOf(
    name: string,
    value: unknown,
): { name: string; text: string }[] {
    if (typeof value === 'string') {
        return [{ name, text: value }];
    }
    const texts = z.record(z.string(), z.string()).safeParse(value);
    return texts.success
        ? Object.entries(texts.data).map(([key, text]) => ({
              name: `${name}.${key}`,
              text,
          }))
        : [];
}

function definitionsIn(name: string, value: unknown): [string, unknown][] {
    if (namedKindSchema.safeParse(value).success) {
        return [[name, value]];
    }
    const group = groupSchema.safeParse(value);
    return group.success
        ? Object.entries(group.data)
              .filter(([, entry]) => namedKindSchema.safeParse(entry).success)
              .map(([key, entry]) => [`${name}.${key}`, entry])
        : [];
}

async function readTemplate(
    emails: string,
    file: string,
): Promise<TemplateFile> {
    const templates: Template[] = [];
    const texts: { name: string; text: string }[] = [];
    const faults: string[] = [];
    try {
        for (const [name, value] of Object.entries(
            await open(resolve(emails, file)),
        )) {
            const found = definitionsIn(name, value);
            for (const [entry, message] of found) {
                const definition = definitionSchema.safeParse(message);
                if (definition.success) {
                    templates.push({
                        file,
                        message,
                        definition: definition.data,
                    });
                } else {
                    faults.push(
                        `${entry}: ${z.prettifyError(definition.error)}`,
                    );
                }
            }
            if (!found.length) {
                texts.push(...textsOf(name, value));
            }
        }
    } catch (error) {
        faults.push(faultText(error));
    }
    return { file, templates, texts, fault: faults.join('\n') || null };
}

export async function readTemplates(emails: string): Promise<TemplateFile[]> {
    const files = await filesIn(emails, '{messages,chat}/**/*.{ts,tsx}');
    return Promise.all(
        files
            .filter(
                (file) =>
                    !NO_TEMPLATES.has(file) && !/(?:^|\/)index\.ts$/.test(file),
            )
            .map((file) => readTemplate(emails, file)),
    );
}

async function readSamples(emails: string, kind: string) {
    const path = resolve(emails, 'samples/index.ts');
    if (!existsSync(path)) {
        return [];
    }
    const { samples } = await open(path);
    return sampleSchema.parse(samples)[kind] ?? [];
}

async function render(
    emails: string,
    template: Template,
    values: unknown,
    channel: MessageChannel,
): Promise<Rendered> {
    const { renderMessage } = renderSchema.parse(
        await open(resolve(emails, 'render.tsx')),
    );
    return renderedSchema.parse(
        await renderMessage(template.message, values, channel),
    );
}

export async function readKept(folder: string): Promise<KeptFile[]> {
    const files = await filesIn(folder, '*.json');
    const kept = await Promise.all(
        files.map(async (file) => {
            const content = await Bun.file(resolve(folder, file)).text();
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
    return kept.sort((first, second) =>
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
    return page(messagePage('Niet gevonden', 'Dit bericht is er niet.', []), 404);
}

function fileView({
    file,
    templates,
    texts,
    fault,
}: TemplateFile): TemplateFileView {
    const messages = templates.map(({ definition }) => ({
        name: definition.label,
        kind: definition.kind,
        channels: definition.channels,
        address: addressOf('/sjabloon', {
            bestand: file,
            soort: definition.kind,
        }),
    }));
    if (texts.length) {
        messages.push({
            name: 'Losse teksten',
            kind: `${texts.length}`,
            channels: [],
            address: addressOf('/teksten', { bestand: file }),
        });
    }
    return {
        file,
        messages,
        fault,
        note:
            messages.length || fault
                ? null
                : 'Hier staat geen los bericht of vaste tekst in.',
    };
}

function keptView({ file, message }: KeptFile): KeptLink {
    return {
        file,
        address: message ? addressOf('/bewaard', { bericht: file }) : null,
        subject: message?.subject || message?.kind || file,
        channel: message?.channel ?? '',
        receiver: message?.receiver ?? '',
        keptAt: message?.keptAt ?? '',
    };
}

async function findTemplate(
    emails: string,
    address: URL,
): Promise<Template | undefined> {
    const file = address.searchParams.get('bestand');
    const kind = address.searchParams.get('soort');
    return (await readTemplates(emails))
        .flatMap((entry) => entry.templates)
        .find(
            (template) =>
                template.file === file && template.definition.kind === kind,
        );
}

async function templatePage(emails: string, address: URL): Promise<Response> {
    const template = await findTemplate(emails, address);
    if (!template) {
        return notFound();
    }
    const { kind, label, channels } = template.definition;
    const samples = await readSamples(emails, kind);
    const variants = await Promise.all(
        samples.map(async ({ name, values }, index): Promise<Variant> => {
            try {
                const shown = await Promise.all(
                    channels.map(async (channel): Promise<Shown> => {
                        const { html, ...rest } = await render(
                            emails,
                            template,
                            values,
                            channel,
                        );
                        return {
                            ...rest,
                            channel,
                            htmlAddress:
                                html === null
                                    ? null
                                    : addressOf('/sjabloon/e-mail', {
                                          bestand: template.file,
                                          soort: kind,
                                          voorbeeld: `${index}`,
                                      }),
                        };
                    }),
                );
                return { name, shown, fault: null };
            } catch (error) {
                return { name, shown: [], fault: faultText(error) };
            }
        }),
    );
    return page(messagePage(label, `${kind}, ${template.file}`, variants));
}

async function templateMail(emails: string, address: URL): Promise<Response> {
    const template = await findTemplate(emails, address);
    if (!template) {
        return notFound();
    }
    const samples = await readSamples(emails, template.definition.kind);
    const sample = samples[Number(address.searchParams.get('voorbeeld'))];
    if (!sample) {
        return notFound();
    }
    const { html } = await render(
        emails,
        template,
        sample.values,
        MessageChannel.Email,
    );
    return html === null ? notFound() : mail(html, address);
}

async function textsPage(emails: string, address: URL): Promise<Response> {
    const file = (await readTemplates(emails)).find(
        (entry) => entry.file === address.searchParams.get('bestand'),
    );
    if (!file) {
        return notFound();
    }
    const variants = file.texts.map(({ name, text }) => ({
        name,
        fault: null,
        shown: [
            {
                channel: file.file.startsWith('chat/')
                    ? MessageChannel.Telegram
                    : MessageChannel.Email,
                subject: '',
                text,
                htmlAddress: null,
                buttons: [],
            },
        ],
    }));
    return page(messagePage('Losse teksten', file.file, variants));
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
                    shown: [{ ...message, htmlAddress }],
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
    { emails, kept }: Folders = FOLDERS,
): Promise<Response> {
    const address = new URL(request.url);
    switch (address.pathname) {
        case '/':
            return page(
                listPage(
                    (await readTemplates(emails)).map(fileView),
                    (await readKept(kept)).map(keptView),
                ),
            );
        case '/sjabloon':
            return templatePage(emails, address);
        case '/sjabloon/e-mail':
            return templateMail(emails, address);
        case '/teksten':
            return textsPage(emails, address);
        case '/bewaard':
            return keptPage(kept, address);
        case '/bewaard/e-mail':
            return keptMail(kept, address);
        default:
            return notFound();
    }
}

if (import.meta.main) {
    const server = Bun.serve({
        hostname: '127.0.0.1',
        port: 0,
        fetch: (request) => answer(request),
        error: (error) =>
            page(
                messagePage('Er ging iets mis', faultText(error), []),
                500,
            ),
    });
    console.log(`Alle berichten: ${server.url}`);
}
