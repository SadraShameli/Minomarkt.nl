import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import type { Payload } from 'payload';
import * as z from 'zod';

import { NO_REFRESH } from '~/content/hooks/refresh';
import { PAGE_LINKS, PageLink } from '~/content/page-link-list';

import { textFromLegalHtml } from './legal-html';

const FOLDER = path.resolve(import.meta.dirname, '../../../../../infra/legal');

const LEGAL_PAGES = [
    { file: 'privacybeleid.html', link: PageLink.Privacy },
    { file: 'cookiebeleid.html', link: PageLink.Cookies },
] as const;

const Placed = z.object({ source: z.string(), stored: z.string() });

const StoredPage = z.object({
    _status: z.string().nullish(),
    blocks: z.array(z.unknown()).nullish(),
    id: z.number(),
    text: z.unknown().optional(),
});
type StoredPage = z.infer<typeof StoredPage>;

type ReadText = (file: string) => Promise<string>;

interface LegalWork {
    readonly isTest: boolean;
    readonly readText?: ReadText;
}

function readFromFolder(file: string): Promise<string> {
    return readFile(path.resolve(FOLDER, file), 'utf8');
}

function fingerprint(value: unknown): string {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function keyOf(link: PageLink): string {
    return `legal-text:${link}`;
}

async function readPage(
    payload: Payload,
    id: number | string,
): Promise<StoredPage> {
    return StoredPage.parse(
        await payload.findByID({
            collection: 'pages',
            depth: 0,
            draft: true,
            id,
        }),
    );
}

async function findPage(
    payload: Payload,
    link: PageLink,
): Promise<StoredPage | null> {
    const links = await payload.findGlobal({ depth: 0, slug: 'page-links' });
    const chosen: unknown = links[link];
    if (typeof chosen === 'number') {
        return readPage(payload, chosen);
    }
    const { docs } = await payload.find({
        collection: 'pages',
        depth: 0,
        draft: true,
        limit: 1,
        where: { address: { equals: PAGE_LINKS[link].usualAddress } },
    });
    return docs[0] ? readPage(payload, docs[0].id) : null;
}

async function place(
    payload: Payload,
    link: PageLink,
    page: StoredPage | null,
    html: string,
): Promise<void> {
    const text = textFromLegalHtml(html);
    const { label, usualAddress } = PAGE_LINKS[link];
    const shared = {
        collection: 'pages',
        context: NO_REFRESH,
        depth: 0,
    } as const;
    const { id } =
        page === null
            ? await payload.create({
                  ...shared,
                  data: {
                      _status: 'published',
                      address: usualAddress,
                      text,
                      title: label,
                  },
              })
            : await payload.update({
                  ...shared,
                  data: { text },
                  draft: page._status === 'draft',
                  id: page.id,
              });
    const stored = await readPage(payload, id);
    await payload.kv.set(keyOf(link), {
        source: fingerprint(html),
        stored: fingerprint(stored.text),
    } satisfies z.infer<typeof Placed>);
}

function isEmpty({ blocks, text }: StoredPage): boolean {
    return !text && (blocks ?? []).length === 0;
}

export async function placeLegalTexts(
    payload: Payload,
    { isTest, readText = readFromFolder }: LegalWork,
): Promise<string[]> {
    const lines: string[] = [];
    for (const { file, link } of LEGAL_PAGES) {
        const { label } = PAGE_LINKS[link];
        const html = await readText(file);
        const page = await findPage(payload, link);
        const placed = Placed.safeParse(await payload.kv.get(keyOf(link)));
        const isOurs =
            placed.success &&
            page !== null &&
            placed.data.stored === fingerprint(page.text);
        if (page !== null && !isEmpty(page) && !isOurs) {
            lines.push(
                `${label}: de tekst is van de eigenaar en blijft staan.`,
            );
        } else if (isOurs && placed.data.source === fingerprint(html)) {
            lines.push(`${label}: de nieuwste tekst staat er al.`);
        } else if (isTest) {
            lines.push(`${label}: de nieuwe tekst wacht.`);
        } else {
            await place(payload, link, page, html);
            lines.push(`${label}: de nieuwe tekst staat erop.`);
        }
    }
    return lines;
}
