import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { MovedAddress } from '@minomarkt/shared/shapes/moved-address';
import type { PhotoList, PhotoQuestion } from '@minomarkt/shared/shapes/photos';
import type { SearchPage } from '@minomarkt/shared/shapes/search';
import type { SiteCleanUp } from '@minomarkt/shared/shapes/site-clean-up';
import { subDays } from 'date-fns';
import {
    type CollectionSlug,
    flattenAllFields,
    getPayload,
    type GlobalSlug,
    type Payload,
    type SelectType,
    type Where,
} from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import { EARLIER_PHOTOS } from '~/content/collections/earlier-photos';
import { MenuDesignKind } from '~/content/collections/menu-designs';
import { MenuPlace } from '~/content/collections/menus';
import { HOME_ADDRESS } from '~/content/fields/address';
import { LinkKind } from '~/content/fields/link';
import { ShopItemKind } from '~/content/fields/shop-items';
import { passOnPhoto } from '~/content/hooks/photo-changed';
import { blocks, designs } from '~/content/lists/made';
import { PAGE_LINKS, PageLink } from '~/content/page-link-list';
import {
    cleanOldAddress,
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/redirect-values';
import {
    mayBeFound,
    pageRecord,
    SEARCHED_COLLECTIONS,
    type SearchedCollection,
} from '~/features/search/content/page-records';
import config from '~/payload.config';

import { CacheName, pageCacheName } from './cache-names';
import { addressOf } from './content-address';
import {
    type ContentBlock,
    type ContentValues,
    type FieldsOfBlock,
    linkFrom,
    type LinkView,
    photoOf,
    plainText,
    RECORD_FIELDS,
    recordFrom,
    type RecordView,
    textFrom,
    type TextView,
    viewOf,
    viewOfBlock,
} from './content-view';
import { openDrafts, showsDrafts } from './drafts';
import { keep } from './keep';
import type { PhotoView } from './photo';

export type {
    ContentBlock,
    ContentValues,
    LinkView,
    RecordView,
    TextNode,
    TextView,
} from './content-view';

const LONGEST_KEPT_SECONDS = 60;
const FOLDERS = 'payload-folders';
const PHOTOS_PER_PAGE = 40;
const WORDS_OF_SUMMARY = 30;
const MOST_UNKNOWN_ADDRESSES = 2000;
const DAYS_OF_EARLIER_PHOTOS = 90;
const DAYS_OF_JOBS = 7;
const DAYS_OF_UNKNOWN_ADDRESSES = 90;

const PAGE_PARTS = {
    blocks: true,
    createdAt: true,
    meta: true,
    photo: true,
    text: true,
} as const;

const PUBLISHED: Where = { _status: { equals: 'published' } };
const BY_HAND = '_order';
const NEWEST_FIRST = '-date';

const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');
const Tick = z
    .boolean()
    .nullish()
    .transform((on) => on === true);
const Rows = z
    .array(z.unknown())
    .nullish()
    .transform((rows) => rows ?? []);
const Key = z.number().transform(String);
const Password = z
    .string()
    .nullish()
    .transform((password) => (password ?? '') || null);

const PageWithPassword = z.looseObject({ password: Password });

const GlobalValues = z.record(z.string(), z.unknown());

const SearchTexts = z
    .object({ description: Words, outOfGoogle: Tick, title: Words })
    .nullish()
    .transform(
        (texts) => texts ?? { description: '', outOfGoogle: false, title: '' },
    );

const PageRow = z.object({
    address: z.string(),
    id: Key,
    meta: SearchTexts,
    needsPassword: z.boolean(),
    title: z.string(),
    updatedAt: z.string(),
});

const PageDocument = z.object({
    blocks: Rows,
    createdAt: z.string().optional(),
    meta: SearchTexts,
    photo: z.unknown().optional(),
    text: z.unknown().optional(),
});

const ArticleRow = z.object({
    address: z.string(),
    date: z.string(),
    id: Key,
    meta: SearchTexts,
    photo: z.unknown().optional(),
    summary: z.string(),
    title: z.string(),
    topic: z.unknown().optional(),
    updatedAt: z.string(),
});

const WrittenArticle = z.looseObject({
    summary: Words,
    text: z.unknown().optional(),
});

const ListedArticle = ArticleRow.extend({ wordCount: z.int() });

const ArticleDocument = ArticleRow.extend({
    summary: Words,
    text: z.unknown().optional(),
});

const TopicRow = z.object({
    address: z.string(),
    id: Key,
    meta: SearchTexts,
    name: z.string(),
});

const QuestionRow = z.object({
    answer: z.unknown().optional(),
    group: z.unknown().optional(),
    id: Key,
    question: z.string(),
});

const QuoteRow = z.object({
    id: Key,
    name: z.string(),
    photo: z.unknown().optional(),
    role: Words,
    text: Words,
});

const LogoRow = z.object({
    id: Key,
    link: z.unknown().optional(),
    name: z.string(),
    picture: z.unknown().optional(),
});

const DesignRow = z.looseObject({
    design: z.enum(MenuDesignKind),
    id: Key,
    name: z.string(),
});

const MenuLinkRow = z.object({
    atBottom: Tick,
    description: Words,
    photo: z.unknown().optional(),
});

const MenuItemRow = MenuLinkRow.extend({
    children: Rows,
    overviewText: Words,
    showMenuSections: Tick,
    showPackages: Tick,
});

const MenuRow = z.object({ items: Rows, place: z.enum(MenuPlace) });

const SiteDocument = z.object({
    icon: z.unknown().optional(),
    socialPhoto: z.unknown().optional(),
});

const RedirectRow = z.object({
    from: z.string(),
    madeBy: z.enum(MadeBy),
    to: z.looseObject({
        reference: z
            .object({
                relationTo: z.string(),
                value: z.unknown().optional(),
            })
            .nullish(),
        shopKind: z.enum(ShopItemKind).nullish(),
        type: z.enum(RedirectTarget),
        url: z.string().nullish(),
    }),
    type: z.enum(RedirectPeriod).nullish(),
});

const DraftQuestion = z.object({
    collection: z.enum(['articles', 'menus', 'pages', 'questions']),
    id: z.coerce.number().int().positive(),
});

const ArticleDraft = ArticleDocument.extend({ address: Words, title: Words });

const DraftRow = z.object({
    address: Words,
    id: Key,
    meta: SearchTexts,
    title: Words,
    updatedAt: z.string(),
});

const OldRow = z.object({
    address: z.string(),
    oldId: z.number().nullish(),
});

const FoundRow = z.object({
    doc: z.object({
        relationTo: z.enum(SEARCHED_COLLECTIONS),
        value: Key,
    }),
});

const OldPhotoRow = z.object({
    oldAddress: z.string().nullish(),
    oldId: z.number().nullish(),
});

export interface PageSummary {
    readonly address: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly needsPassword: boolean;
    readonly title: string;
    readonly updatedAt: string;
}

export interface ClosedPage extends PageSummary {
    readonly needsPassword: true;
}

export interface OpenPage extends PageSummary {
    readonly blocks: readonly ContentBlock[];
    readonly madeAt?: string;
    readonly needsPassword: false;
    readonly photo: PhotoView | null;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: TextView | null;
}

export type PageView = ClosedPage | OpenPage;

export interface ArticleSummary {
    readonly address: string;
    readonly date: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly photo: PhotoView | null;
    readonly summary: string;
    readonly title: string;
    readonly topic: RecordView | null;
    readonly updatedAt: string;
    readonly wordCount: number;
}

export interface ArticleView extends ArticleSummary {
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: TextView | null;
}

export interface TopicView {
    readonly address: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly name: string;
    readonly searchDescription: string;
    readonly searchTitle: string;
}

export interface QuestionView {
    readonly answer: TextView | null;
    readonly group: RecordView | null;
    readonly id: Id;
    readonly question: string;
}

export interface QuoteView {
    readonly id: Id;
    readonly name: string;
    readonly photo: PhotoView | null;
    readonly role: string;
    readonly text: string;
}

export interface LogoView {
    readonly id: Id;
    readonly link: LinkView | null;
    readonly name: string;
    readonly picture: PhotoView | null;
}

export interface MenuLinkView {
    readonly atBottom: boolean;
    readonly description: string;
    readonly link: LinkView;
    readonly photo: PhotoView | null;
}

export interface MenuItemView extends Omit<MenuLinkView, 'atBottom'> {
    readonly children: readonly MenuLinkView[];
    readonly overviewText: string;
    readonly showMenuSections: boolean;
    readonly showPackages: boolean;
}

export type MenusView = Readonly<Record<MenuPlace, readonly MenuItemView[]>>;

export interface MenuDesignView {
    readonly design: MenuDesignKind;
    readonly id: Id;
    readonly name: string;
    readonly settings: ContentValues;
}

export interface SiteView {
    readonly icon: PhotoView | null;
    readonly socialPhoto: PhotoView | null;
}

export type PageLinksView = Readonly<Record<PageLink, RecordView | null>>;

export type RedirectGoal =
    | { readonly address: string; readonly type: 'address' }
    | {
          readonly collection: string | null;
          readonly record: RecordView | null;
          readonly type: 'content';
      }
    | { readonly type: 'gone' }
    | {
          readonly id: Id;
          readonly kind: ShopItemKind;
          readonly type: 'shop';
      };

export interface RedirectView {
    readonly from: string;
    readonly goal: RedirectGoal;
    readonly isTemporary: boolean;
    readonly madeBy: MadeBy;
}

export interface FoundContent {
    readonly collection: SearchedCollection;
    readonly id: Id;
}

export type Draft =
    { readonly article: ArticleView } | { readonly page: OpenPage };

interface ListQuestion {
    readonly collection: CollectionSlug;
    readonly draft?: boolean;
    readonly select?: SelectType;
    readonly showHiddenFields?: boolean;
    readonly sort?: string;
    readonly where?: Where;
}

function readKept<Kept>(
    name: string,
    tags: string[],
    read: (payload: Payload) => Promise<Kept>,
): Promise<Kept> {
    return keep(
        {
            name: ['content', name],
            seconds: LONGEST_KEPT_SECONDS,
            tags: [CacheName.Content, ...tags],
        },
        async () => read(await getPayload({ config, cron: true })),
    );
}

async function findAll(payload: Payload, question: ListQuestion) {
    const { docs } = await payload.find({
        draft: false,
        ...question,
        depth: 1,
        pagination: false,
        populate: RECORD_FIELDS,
    });
    return docs;
}

async function readRows<Row extends z.ZodType>(
    question: ListQuestion,
    shape: Row,
    tags: string[] = [],
): Promise<z.output<Row>[]> {
    const rows = await readKept(`all ${question.collection}`, tags, (payload) =>
        findAll(payload, question),
    );
    return z.array(shape).parse(rows);
}

async function readLiveRows<Row extends z.ZodType>(
    question: Pick<ListQuestion, 'collection' | 'sort'>,
    shape: Row,
    tags: string[] = [],
): Promise<z.output<Row>[]> {
    if (!showsDrafts(question.collection)) {
        return readRows({ ...question, where: PUBLISHED }, shape, tags);
    }
    const payload = await getPayload({ config, cron: true });
    return z
        .array(shape)
        .parse(await findAll(payload, { ...question, draft: true }));
}

const readGlobalDocument = cache((slug: GlobalSlug) =>
    readKept(`global ${slug}`, [CacheName.Site], (payload) =>
        payload.findGlobal({
            depth: 1,
            draft: false,
            populate: RECORD_FIELDS,
            slug,
        }),
    ),
);

const fieldsOfBlock: FieldsOfBlock = (slug) => {
    const block = blocks.find((one) => one.slug === slug);
    return block && flattenAllFields({ cache: true, fields: block.fields });
};

function notNull<Value>(value: Value | null): value is Value {
    return value !== null;
}

function wordsIn(text: unknown): string[] {
    const written = z
        .object({ root: z.looseObject({ type: z.string() }) })
        .nullish()
        .parse(text);
    return written ? plainText(written.root).split(/\s+/).filter(Boolean) : [];
}

function startOf(words: readonly string[]): string {
    const start = words.slice(0, WORDS_OF_SUMMARY).join(' ');
    return words.length > WORDS_OF_SUMMARY ? `${start}…` : start;
}

export const readPages = cache(async (): Promise<PageSummary[]> => {
    const rows = await readKept('pages', [], async (payload) => {
        const pages = await findAll(payload, {
            collection: 'pages',
            select: {
                address: true,
                meta: { outOfGoogle: true },
                password: true,
                title: true,
                updatedAt: true,
            },
            sort: BY_HAND,
            where: PUBLISHED,
        });
        return z
            .array(PageWithPassword)
            .parse(pages)
            .map(({ password, ...page }) => ({
                ...page,
                needsPassword: password !== null,
            }));
    });
    return z
        .array(PageRow)
        .parse(rows)
        .map(({ meta, ...row }) => ({
            ...row,
            address: addressOf('page', row.address),
            isOutOfGoogle: meta.outOfGoogle,
        }));
});

async function openPageOf(
    summary: PageSummary,
    page: unknown,
): Promise<OpenPage> {
    const {
        blocks: rows,
        createdAt: madeAt,
        meta,
        photo,
        text,
    } = PageDocument.parse(page);
    const views = await Promise.all(
        rows.map((row) => viewOfBlock(row, fieldsOfBlock)),
    );
    return {
        ...summary,
        blocks: views.filter(notNull),
        madeAt,
        needsPassword: false,
        photo: photoOf(photo),
        searchDescription: meta.description,
        searchTitle: meta.title,
        text: await textFrom(text, fieldsOfBlock),
    };
}

const readPublicPage = cache(
    async (summary: PageSummary): Promise<OpenPage | null> => {
        const { id } = summary;
        const tags = [pageCacheName(id)];
        const [page] = await readKept(`page ${id}`, tags, (payload) =>
            findAll(payload, {
                collection: 'pages',
                select: PAGE_PARTS,
                where: {
                    and: [
                        PUBLISHED,
                        { id: { equals: id } },
                        {
                            or: [
                                { password: { exists: false } },
                                { password: { equals: '' } },
                            ],
                        },
                    ],
                },
            }),
        );
        return page === undefined ? null : openPageOf(summary, page);
    },
);

async function findLivePage(id: Id, select: SelectType) {
    const payload = await getPayload({ config, cron: true });
    const [page] = await findAll(payload, {
        collection: 'pages',
        select,
        where: { and: [PUBLISHED, { id: { equals: id } }] },
    });
    return page;
}

export async function readPagePassword(id: Id): Promise<string | null> {
    const page = await findLivePage(id, { password: true });
    return page === undefined ? null : PageWithPassword.parse(page).password;
}

export async function readClosedPage(
    summary: ClosedPage,
): Promise<OpenPage | null> {
    const page = await findLivePage(summary.id, PAGE_PARTS);
    return page === undefined ? null : openPageOf(summary, page);
}

async function readOnePage(
    isWanted: (page: PageSummary) => boolean,
): Promise<PageView | null> {
    const page = (await readPages()).find(isWanted);
    if (page === undefined) {
        return null;
    }
    return page.needsPassword
        ? { ...page, needsPassword: true }
        : readPublicPage(page);
}

export const readPage = cache((address: string) =>
    readOnePage((page) => page.address === address),
);

export const readPageById = cache((id: Id) =>
    readOnePage((page) => page.id === id),
);

export const readArticles = cache(async (): Promise<ArticleSummary[]> => {
    const rows = await readKept('articles with words', [], async (payload) => {
        const articles = await findAll(payload, {
            collection: 'articles',
            sort: NEWEST_FIRST,
            where: PUBLISHED,
        });
        return z
            .array(WrittenArticle)
            .parse(articles)
            .map(({ summary, text, ...article }) => {
                const words = wordsIn(text);
                return {
                    ...article,
                    summary: summary || startOf(words),
                    wordCount: words.length,
                };
            });
    });
    return z
        .array(ListedArticle)
        .parse(rows)
        .map(({ meta, ...row }) => ({
            ...row,
            address: addressOf('article', row.address),
            isOutOfGoogle: meta.outOfGoogle,
            photo: photoOf(row.photo),
            topic: recordFrom('topics', row.topic),
        }));
});

async function readOneArticle(
    isWanted: (article: ArticleSummary) => boolean,
): Promise<ArticleView | null> {
    const summary = (await readArticles()).find(isWanted);
    if (summary === undefined) {
        return null;
    }
    const [article] = await readKept(`article ${summary.id}`, [], (payload) =>
        findAll(payload, {
            collection: 'articles',
            where: { and: [PUBLISHED, { id: { equals: summary.id } }] },
        }),
    );
    if (article === undefined) {
        return null;
    }
    const { meta, text } = ArticleDocument.parse(article);
    return {
        ...summary,
        searchDescription: meta.description,
        searchTitle: meta.title,
        text: await textFrom(text, fieldsOfBlock),
    };
}

export const readArticle = cache((address: string) =>
    readOneArticle((article) => article.address === address),
);

export const readTopics = cache(async (): Promise<TopicView[]> => {
    const rows = await readRows(
        { collection: 'topics', sort: BY_HAND },
        TopicRow,
    );
    return rows.map(({ meta, ...topic }) => ({
        ...topic,
        isOutOfGoogle: meta.outOfGoogle,
        searchDescription: meta.description,
        searchTitle: meta.title,
    }));
});

export const readQuestions = cache(async (): Promise<QuestionView[]> => {
    const rows = await readLiveRows(
        { collection: 'questions', sort: BY_HAND },
        QuestionRow,
    );
    return Promise.all(
        rows.map(async ({ answer, group, id, question }) => ({
            answer: await textFrom(answer, fieldsOfBlock),
            group: recordFrom('question-groups', group),
            id,
            question,
        })),
    );
});

export const readQuotes = cache(async (): Promise<QuoteView[]> => {
    const rows = await readLiveRows(
        { collection: 'quotes', sort: BY_HAND },
        QuoteRow,
    );
    return rows.map((row) => ({ ...row, photo: photoOf(row.photo) }));
});

export const readLogos = cache(async (): Promise<LogoView[]> => {
    const rows = await readLiveRows(
        { collection: 'logos', sort: BY_HAND },
        LogoRow,
    );
    return Promise.all(
        rows.map(async (row) => ({
            ...row,
            link: await linkFrom(row.link),
            picture: photoOf(row.picture),
        })),
    );
});

async function menuLinkOf(row: unknown): Promise<MenuLinkView | null> {
    const link = await linkFrom(row);
    return (
        link && {
            ...MenuLinkRow.parse(row),
            link,
            photo: photoOf(MenuLinkRow.parse(row).photo),
        }
    );
}

async function menuItemOf(row: unknown): Promise<MenuItemView | null> {
    const item = await menuLinkOf(row);
    if (item === null) {
        return null;
    }
    const { children, overviewText, showMenuSections, showPackages } =
        MenuItemRow.parse(row);
    return {
        children: (await Promise.all(children.map(menuLinkOf))).filter(notNull),
        description: item.description,
        link: item.link,
        overviewText,
        photo: item.photo,
        showMenuSections,
        showPackages,
    };
}

export const readMenus = cache(async (): Promise<MenusView> => {
    const menus = await readLiveRows({ collection: 'menus' }, MenuRow, [
        CacheName.Menus,
    ]);
    const itemsOf = async (place: MenuPlace) => {
        const rows = menus.find((menu) => menu.place === place)?.items ?? [];
        return (await Promise.all(rows.map(menuItemOf))).filter(notNull);
    };
    const [main, footer, legal] = await Promise.all([
        itemsOf(MenuPlace.Main),
        itemsOf(MenuPlace.Footer),
        itemsOf(MenuPlace.Legal),
    ]);
    return { footer, legal, main };
});

export const readMenuDesigns = cache(async (): Promise<MenuDesignView[]> => {
    const rows = await readRows(
        {
            collection: 'menu-designs',
            sort: BY_HAND,
            where: { and: [PUBLISHED, { on: { equals: true } }] },
        },
        DesignRow,
    );
    return Promise.all(
        rows.map(async ({ design, id, name, ...settings }) => {
            const fields =
                designs.find(({ slug }) => slug === design)?.fields ?? [];
            return {
                design,
                id,
                name,
                settings: await viewOf(
                    flattenAllFields({ cache: true, fields }),
                    settings[design] ?? {},
                    fieldsOfBlock,
                ),
            };
        }),
    );
});

export const readSite = cache(async (): Promise<SiteView> => {
    const { icon, socialPhoto } = SiteDocument.parse(
        await readGlobalDocument('site'),
    );
    return { icon: photoOf(icon), socialPhoto: photoOf(socialPhoto) };
});

export const readPageLinks = cache(async (): Promise<PageLinksView> => {
    const [stored, pages] = await Promise.all([
        readGlobalDocument('page-links'),
        readPages(),
    ]);
    const chosen = GlobalValues.parse(stored);
    const recordOf = (link: PageLink): RecordView | null => {
        const record = recordFrom('pages', chosen[link]);
        if (record !== null) {
            return record;
        }
        const usual = addressOf('page', PAGE_LINKS[link].usualAddress);
        const page = pages.find(({ address }) => address === usual);
        return page === undefined
            ? null
            : { address: page.address, id: page.id, name: page.title };
    };
    return {
        about: recordOf(PageLink.About),
        articles: recordOf(PageLink.Articles),
        catering: recordOf(PageLink.Catering),
        contact: recordOf(PageLink.Contact),
        cookies: recordOf(PageLink.Cookies),
        menu: recordOf(PageLink.Menu),
        order: recordOf(PageLink.Order),
        privacy: recordOf(PageLink.Privacy),
        shop: recordOf(PageLink.Shop),
        welcome: recordOf(PageLink.Welcome),
    };
});

export async function readGlobal<Shape extends z.ZodType>(
    slug: GlobalSlug,
    shape: Shape,
): Promise<z.output<Shape>> {
    const { globals } = await config;
    const global = globals.find((one) => one.slug === slug);
    if (global === undefined) {
        throw new Error(`There is no global ${slug}.`);
    }
    return shape.parse(
        await viewOf(
            global.flattenedFields,
            await readGlobalDocument(slug),
            fieldsOfBlock,
        ),
    );
}

const NO_RECORD = { relationTo: null, value: null } as const;

function goalOf({ from, to }: z.output<typeof RedirectRow>): RedirectGoal {
    if (to.type === RedirectTarget.Gone) {
        return { type: 'gone' };
    }
    if (to.type === RedirectTarget.OwnAddress && to.url) {
        return { address: to.url, type: 'address' };
    }
    if (to.type === RedirectTarget.Content) {
        const { relationTo, value } = to.reference ?? NO_RECORD;
        return {
            collection: relationTo,
            record: relationTo === null ? null : recordFrom(relationTo, value),
            type: 'content',
        };
    }
    if (to.type === RedirectTarget.Shop && to.shopKind) {
        const id = to[to.shopKind];
        if (typeof id === 'string') {
            return { id, kind: to.shopKind, type: 'shop' };
        }
    }
    throw new Error(`The redirect from ${from} has no target.`);
}

export const readRedirects = cache(async (): Promise<RedirectView[]> => {
    const rows = await readRows(
        { collection: 'redirects', where: { on: { equals: true } } },
        RedirectRow,
        [CacheName.Redirects],
    );
    return rows.map((row) => ({
        from: row.from,
        goal: goalOf(row),
        isTemporary: row.type === RedirectPeriod.Temporary,
        madeBy: row.madeBy,
    }));
});

export const readAddressesOfOldRecords = cache(
    async (): Promise<ReadonlyMap<number, string>> => {
        const rowsOf = async (collection: 'articles' | 'pages') =>
            z.array(OldRow).parse(
                await readKept(`old ${collection}`, [], (payload) =>
                    findAll(payload, {
                        collection,
                        select: { address: true, oldId: true },
                        showHiddenFields: true,
                        where: PUBLISHED,
                    }),
                ),
            );
        const [pages, articles] = await Promise.all([
            rowsOf('pages'),
            rowsOf('articles'),
        ]);
        const entriesOf = (
            kind: 'article' | 'page',
            rows: z.output<typeof OldRow>[],
        ) =>
            rows.flatMap(({ address, oldId }) =>
                typeof oldId === 'number'
                    ? [[oldId, addressOf(kind, address)] as const]
                    : [],
            );
        return new Map([
            ...entriesOf('page', pages),
            ...entriesOf('article', articles),
        ]);
    },
);

function pageAround(question: unknown): OpenPage {
    const record = recordFrom('questions', question);
    return {
        address: '',
        blocks: [
            {
                blockType: 'accordion',
                button: null,
                chooseQuestions: true,
                groups: [],
                id: 'vraag',
                items: [],
                photo: null,
                questions: record === null ? [] : [record],
                text: '',
                title: '',
                useQuestions: true,
            },
        ],
        id: 'vraag',
        isOutOfGoogle: false,
        needsPassword: false,
        photo: null,
        searchDescription: '',
        searchTitle: '',
        text: null,
        title: 'Vraag',
        updatedAt: '',
    };
}

export async function readDraft(
    collection: string,
    id: string,
): Promise<Draft | null> {
    const wanted = DraftQuestion.safeParse({ collection, id });
    if (!wanted.success || !(await openDrafts())) {
        return null;
    }
    const payload = await getPayload({ config, cron: true });
    const found = await payload.findByID({
        collection: wanted.data.collection,
        depth: 1,
        disableErrors: true,
        draft: true,
        id: wanted.data.id,
        populate: RECORD_FIELDS,
    });
    if (!found) {
        return null;
    }
    if (wanted.data.collection === 'menus') {
        const home = await readPage(HOME_ADDRESS);
        return home?.needsPassword === false ? { page: home } : null;
    }
    if (wanted.data.collection === 'questions') {
        return { page: pageAround(found) };
    }
    if (wanted.data.collection === 'pages') {
        const { address, title, updatedAt, ...row } = DraftRow.parse(found);
        return {
            page: await openPageOf(
                {
                    address: address && addressOf(LinkKind.Page, address),
                    id: row.id,
                    isOutOfGoogle: row.meta.outOfGoogle,
                    needsPassword: false,
                    title,
                    updatedAt,
                },
                found,
            ),
        };
    }
    const { address, meta, photo, summary, text, topic, ...article } =
        ArticleDraft.parse(found);
    const words = wordsIn(text);
    return {
        article: {
            ...article,
            address: address && addressOf(LinkKind.Article, address),
            isOutOfGoogle: meta.outOfGoogle,
            photo: photoOf(photo),
            searchDescription: meta.description,
            searchTitle: meta.title,
            summary: summary || startOf(words),
            text: await textFrom(text, fieldsOfBlock),
            topic: recordFrom('topics', topic),
            wordCount: words.length,
        },
    };
}

const readOldPhotos = cache(async () => {
    const photos = await readKept('old photos', [], (payload) =>
        findAll(payload, {
            collection: 'media',
            showHiddenFields: true,
            where: {
                or: [
                    { oldAddress: { exists: true } },
                    { oldId: { exists: true } },
                ],
            },
        }),
    );
    return photos.map((record) => ({
        ...OldPhotoRow.parse(record),
        photo: photoOf(record),
    }));
});

export async function readOldPhoto(
    question: { readonly oldAddress: string } | { readonly oldId: number },
): Promise<PhotoView | null> {
    const photos = await readOldPhotos();
    const found = photos.find((one) =>
        'oldId' in question
            ? one.oldId === question.oldId
            : one.oldAddress === question.oldAddress,
    );
    return found?.photo ?? null;
}

export async function noteUnknownAddress(address: string): Promise<void> {
    const payload = await getPayload({ config, cron: true });
    const now = new Date().toISOString();
    const countAgain = (): Promise<unknown> =>
        payload.db.updateOne({
            collection: 'unknown-addresses',
            data: { lastSeen: now, times: { $inc: 1 } },
            options: { atomic: true },
            where: { address: { equals: address } },
        });
    if ((await countAgain()) !== null) {
        return;
    }
    try {
        await payload.create({
            collection: 'unknown-addresses',
            data: { address, firstSeen: now, lastSeen: now, times: 1 },
            depth: 0,
        });
    } catch (error) {
        if ((await countAgain()) === null) {
            throw error;
        }
        return;
    }
    await dropUnknownAddresses(payload);
}

async function dropUnknownAddresses(payload: Payload): Promise<void> {
    const { totalDocs } = await payload.count({
        collection: 'unknown-addresses',
    });
    if (totalDocs <= MOST_UNKNOWN_ADDRESSES) {
        return;
    }
    const { docs } = await payload.find({
        collection: 'unknown-addresses',
        depth: 0,
        limit: totalDocs - MOST_UNKNOWN_ADDRESSES,
        sort: ['times', 'lastSeen'],
    });
    await payload.delete({
        collection: 'unknown-addresses',
        where: { id: { in: docs.map(({ id }) => id) } },
    });
}

async function deleteOld(
    payload: Payload,
    collection: CollectionSlug,
    where: Where,
): Promise<number> {
    const { docs, errors } = await payload.delete({
        collection,
        depth: 0,
        where,
    });
    if (errors.length > 0) {
        throw new Error(
            `${errors.length} old records of ${collection} are still there.`,
        );
    }
    return docs.length;
}

async function passOnWaitingPhotos(
    payload: Payload,
): Promise<Pick<SiteCleanUp, 'photosPassedOn' | 'photosWaiting'>> {
    const { docs } = await payload.find({
        collection: 'media',
        depth: 0,
        pagination: false,
        select: { waitsForShop: true },
        where: { waitsForShop: { equals: true } },
    });
    let photosPassedOn = 0;
    for (const { id } of docs) {
        photosPassedOn += (await passOnPhoto(payload, id)) ? 1 : 0;
    }
    return { photosPassedOn, photosWaiting: docs.length - photosPassedOn };
}

export async function cleanUpContent(now: Date): Promise<SiteCleanUp> {
    const payload = await getPayload({ config, cron: true });
    const before = (days: number) => subDays(now, days).toISOString();
    return {
        ...(await passOnWaitingPhotos(payload)),
        earlierPhotos: await deleteOld(payload, EARLIER_PHOTOS, {
            createdAt: { less_than: before(DAYS_OF_EARLIER_PHOTOS) },
        }),
        finishedJobs: await deleteOld(payload, 'payload-jobs', {
            and: [
                {
                    or: [
                        { completedAt: { exists: true } },
                        { hasError: { equals: true } },
                    ],
                },
                { updatedAt: { less_than: before(DAYS_OF_JOBS) } },
            ],
        }),
        unknownAddresses: await deleteOld(payload, 'unknown-addresses', {
            lastSeen: { less_than: before(DAYS_OF_UNKNOWN_ADDRESSES) },
        }),
    };
}

const FolderRow = z.object({
    folder: Key.nullish(),
    id: Key,
    name: z.string(),
});

const NamedFile = z.object({ filename: z.string() });

function wherePhotos({ folder, photo, word }: PhotoQuestion): Where {
    return {
        and: [
            ...(photo === undefined ? [] : [{ id: { equals: photo } }]),
            ...(folder === undefined ? [] : [{ folder: { equals: folder } }]),
            ...(word
                ? [
                      {
                          or: [
                              { filename: { like: word } },
                              { alternativeText: { like: word } },
                          ],
                      },
                  ]
                : []),
        ],
    };
}

export async function readPhotoList(
    question: PhotoQuestion,
): Promise<PhotoList> {
    const payload = await getPayload({ config, cron: true });
    const [media, folders] = await Promise.all([
        payload.find({
            collection: 'media',
            depth: 0,
            limit: PHOTOS_PER_PAGE,
            page: question.page,
            sort: 'filename',
            where: wherePhotos(question),
        }),
        payload.find({
            collection: FOLDERS,
            depth: 0,
            pagination: false,
        }),
    ]);
    return {
        folders: z
            .array(FolderRow)
            .parse(folders.docs)
            .map(({ folder, id, name }) => ({
                id,
                name,
                parentId: folder ?? null,
            }))
            .toSorted((one, other) => one.name.localeCompare(other.name, 'nl')),
        pages: media.totalPages,
        photos: media.docs.flatMap((record) => {
            const photo = photoOf(record);
            const { filename } = NamedFile.parse(record);
            return photo ? [{ ...photo, name: filename }] : [];
        }),
    };
}

export async function readSearchPages(): Promise<SearchPage[]> {
    const lists = await readKept('search pages', [], (payload) =>
        Promise.all(
            SEARCHED_COLLECTIONS.map(async (collection) => {
                const { docs } = await payload.find({
                    collection,
                    depth: 1,
                    draft: false,
                    pagination: false,
                    where: PUBLISHED,
                });
                return docs
                    .filter(mayBeFound)
                    .map((page) => pageRecord(collection, page, fieldsOfBlock));
            }),
        ),
    );
    return lists.flat();
}

export async function searchContent(
    words: readonly string[],
): Promise<FoundContent[]> {
    const payload = await getPayload({ config, cron: true });
    const { docs } = await payload.find({
        collection: 'search',
        depth: 0,
        pagination: false,
        select: { doc: true },
        sort: ['-priority', 'title'],
        where: {
            and: words.map((word) => ({
                or: ['title', 'summary', 'topic', 'text'].map((field) => ({
                    [field]: { like: word },
                })),
            })),
        },
    });
    return z
        .array(FoundRow)
        .parse(docs)
        .map(({ doc }) => ({ collection: doc.relationTo, id: doc.value }));
}

const StoredRedirect = z.object({
    id: z.union([z.number(), z.string()]),
    madeBy: z.enum(MadeBy),
    on: Tick,
});

async function findRedirectFrom(payload: Payload, from: string) {
    const { docs } = await payload.find({
        collection: 'redirects',
        depth: 0,
        limit: 1,
        where: { from: { equals: from } },
    });
    return docs[0] === undefined ? null : StoredRedirect.parse(docs[0]);
}

export async function redirectToShopItem({
    id,
    kind,
    newPath,
    oldPath,
}: MovedAddress): Promise<void> {
    const payload = await getPayload({ config, cron: true });
    const from = cleanOldAddress(oldPath);
    const now = cleanOldAddress(newPath);
    const atNewAddress = await findRedirectFrom(payload, now);
    if (atNewAddress?.on === true) {
        await payload.update({
            collection: 'redirects',
            data: { on: false },
            id: atNewAddress.id,
        });
    }
    if (from === now) {
        return;
    }
    const data = {
        from,
        madeBy: MadeBy.Itself,
        on: true,
        to: { [kind]: id, shopKind: kind, type: RedirectTarget.Shop },
        type: RedirectPeriod.Lasting,
    };
    const change = async (): Promise<boolean> => {
        const known = await findRedirectFrom(payload, from);
        if (known === null) {
            return false;
        }
        if (!known.on || known.madeBy !== MadeBy.Owner) {
            await payload.update({
                collection: 'redirects',
                data,
                id: known.id,
            });
        }
        return true;
    };
    if (await change()) {
        return;
    }
    try {
        await payload.create({ collection: 'redirects', data });
    } catch (error) {
        if (!(await change())) {
            throw error;
        }
    }
}
