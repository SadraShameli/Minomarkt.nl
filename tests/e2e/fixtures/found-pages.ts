import type { PageLink } from '@minomarkt/web/src/content/utilities/page-link-list';
import { USUAL_ADDRESSES } from '@minomarkt/web/src/content/utilities/usual-addresses';
import { type APIRequestContext, expect } from '@playwright/test';
import { z } from 'zod';

import { readSetting } from './settings.ts';
import { OWN_ADDRESS } from './store.ts';

const PUBLISHED = 'published';
const HOME = '/';

const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');

const Block = z.looseObject({ blockType: z.string() });

const Meta = z
    .object({
        description: Words,
        outOfGoogle: z.boolean().nullish(),
        title: Words,
    })
    .nullish()
    .transform((meta) => ({
        isOutOfGoogle: meta?.outOfGoogle === true,
        searchDescription: meta?.description ?? '',
        searchTitle: meta?.title ?? '',
    }));

const Page = z
    .object({
        _status: z.string().nullish(),
        address: Words,
        blocks: z
            .array(Block)
            .nullish()
            .transform((blocks) => blocks ?? []),
        id: z.number(),
        meta: Meta,
        password: Words,
        title: Words,
    })
    .transform(({ _status, address, meta, password, ...page }) => ({
        ...page,
        ...meta,
        address: address === HOME ? HOME : `/${address}/`,
        isClosed: password !== '',
        isPublished: _status === PUBLISHED,
    }));
export type FoundPage = z.infer<typeof Page>;

const Article = z
    .object({
        _status: z.string().nullish(),
        address: Words,
        id: z.number(),
        summary: Words,
        title: Words,
        topic: z.number().nullish(),
    })
    .transform(({ _status, address, ...article }) => ({
        ...article,
        address: `/kennisbank/${address}/`,
        isInvented: address.startsWith(OWN_ADDRESS),
        isPublished: _status === PUBLISHED,
    }));
export type FoundArticle = z.infer<typeof Article>;

const Topic = z.object({
    address: z.string(),
    id: z.number(),
    name: z.string(),
});
export type FoundTopic = z.infer<typeof Topic>;

const Design = z.object({ design: z.string(), name: z.string() });
export type FoundDesign = z.infer<typeof Design>;

const Quote = z.object({ name: z.string() });

const PageLinks = z.record(z.string(), z.unknown());

function listOf<Row extends z.ZodType>(row: Row) {
    return z.object({ docs: z.array(row) });
}

export class FoundPages {
    public constructor(private readonly owner: APIRequestContext) {}

    public async all(): Promise<readonly FoundPage[]> {
        return (await this.read('/pages', listOf(Page))).docs;
    }

    public async open(): Promise<readonly FoundPage[]> {
        return (await this.all()).filter(
            ({ isClosed, isPublished }) => isPublished && !isClosed,
        );
    }

    public async withBlock(type: string): Promise<FoundPage> {
        const found = (await this.open()).find(({ blocks }) =>
            blocks.some(({ blockType }) => blockType === type),
        );
        if (found === undefined) {
            throw new Error(`No page has the block ${type}.`);
        }
        return found;
    }

    public async chosen(link: PageLink): Promise<FoundPage> {
        const links = await this.read('/globals/page-links', PageLinks);
        const chosenId = links[link];
        const found = (await this.open()).find(({ address, id }) =>
            chosenId ? id === chosenId : address === USUAL_ADDRESSES[link],
        );
        if (found === undefined) {
            throw new Error(`No page is chosen for ${link}.`);
        }
        return found;
    }

    public async articles(): Promise<readonly FoundArticle[]> {
        return (await this.read('/articles', listOf(Article))).docs;
    }

    public async topics(): Promise<readonly FoundTopic[]> {
        return (await this.read('/topics', listOf(Topic))).docs;
    }

    public async designs(): Promise<readonly FoundDesign[]> {
        return (await this.read('/menu-designs', listOf(Design))).docs;
    }

    public async quotedPeople(): Promise<readonly string[]> {
        return (await this.read('/quotes', listOf(Quote))).docs.map(
            ({ name }) => name,
        );
    }

    private async read<Shape extends z.ZodType>(
        path: string,
        shape: Shape,
    ): Promise<z.output<Shape>> {
        const address = new URL(`/api${path}`, readSetting('SITE_ADDRESS'));
        address.search = new URLSearchParams({
            depth: '0',
            pagination: 'false',
        }).toString();
        const answer = await this.owner.get(address.href);
        expect(answer.ok(), `${path}: ${answer.status()}`).toBe(true);
        return shape.parse(await answer.json());
    }
}
