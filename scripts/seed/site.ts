import { Menu } from '@minomarkt/shared/shapes/catalogue';
import { Role } from '@minomarkt/shared/values/people';
import { findRefusal } from '@minomarkt/web/src/content/fields/address';
import { LinkKind } from '@minomarkt/web/src/content/fields/link';
import { ShopItemKind } from '@minomarkt/web/src/content/fields/shop-items';
import { NO_REFRESH } from '@minomarkt/web/src/content/hooks/refresh';
import { blocks } from '@minomarkt/web/src/content/lists/blocks';
import { designs } from '@minomarkt/web/src/content/lists/designs';
import { globals } from '@minomarkt/web/src/content/lists/globals';
import {
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '@minomarkt/web/src/content/redirect-values';
import { STAFF_STRATEGY } from '@minomarkt/web/src/content/sign-in/strategy';
import { environment } from '@minomarkt/web/src/environment';
import config from '@minomarkt/web/src/payload.config';
import { type CollectionSlug, type Field, getPayload } from 'payload';

import {
    categories,
    choiceGroups,
    dishes,
    packages,
    photoFile,
    photos,
} from './catalogue.ts';
import { fill, type Finder, targetValues } from './fill.ts';
import { menuDesigns } from './menu-designs.ts';
import {
    articles,
    type ContentState,
    GONE_DISH,
    menus,
    type Page,
    pageLinks,
    pages,
    questionGroups,
    questions,
    quotes,
    redirects,
    siteTexts,
    topics,
} from './pages.ts';
import { textOf, textOfPage } from './rich-text.ts';
import { dateOf, idOf } from './tools.ts';

type Values = Record<string, unknown>;

const LIVE: ContentState = { kind: 'published' };
const LONGEST_ANSWER_MS = 30_000;
const OWNER = {
    _strategy: STAFF_STRATEGY,
    collection: 'users',
    id: 0,
    role: Role.Owner,
} as const;

const payload = await getPayload({ config });
const records = new Map<string, number>();
const shopItems = await readShopItems();

const finder: Finder = {
    record: (collection, key) =>
        Promise.resolve(idOf(records, `${collection} ${key}`)),
    shopItem: (kind, key) => idOf(shopItems, `${kind} ${key}`),
};

async function readShopItems(): Promise<ReadonlyMap<string, string>> {
    const answer = await fetch(
        new URL('/store/shop/menu', environment.MEDUSA_URL),
        {
            headers: {
                'x-publishable-api-key': environment.MEDUSA_PUBLISHABLE_KEY,
                'x-site-key': environment.SITE_KEY,
            },
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        },
    );
    if (!answer.ok) {
        throw new Error(`Medusa gave no menu: ${answer.status}.`);
    }
    const menu = Menu.parse(await answer.json());
    const idsOf = (
        kind: ShopItemKind,
        wanted: readonly { readonly address: string; readonly key: string }[],
        found: readonly { readonly address: string; readonly id: string }[],
    ) =>
        wanted.flatMap(({ address, key }) => {
            const item = found.find((one) => one.address === address);
            return item ? [[`${kind} ${key}`, item.id] as const] : [];
        });
    const groups = menu.dishes.flatMap((dish) => dish.choiceGroups);
    return new Map([
        ...idsOf(ShopItemKind.Category, categories, menu.categories),
        ...idsOf(ShopItemKind.Dish, dishes, menu.dishes),
        ...idsOf(ShopItemKind.Package, packages, menu.packages),
        ...choiceGroups.flatMap(({ key, title }) => {
            const group = groups.find((one) => one.title === title);
            return group
                ? [[`${ShopItemKind.ChoiceGroup} ${key}`, group.id] as const]
                : [];
        }),
        [`${ShopItemKind.Dish} ${GONE_DISH}`, GONE_DISH] as const,
    ]);
}

async function make(
    collection: CollectionSlug,
    key: string,
    data: Values,
    state: ContentState | null = LIVE,
): Promise<void> {
    const isLive = state === null || state.kind === 'published';
    const record: Values = {
        ...data,
        ...(state && { _status: isLive ? 'published' : 'draft' }),
    };
    const { id } = await payload.create({
        collection,
        context: NO_REFRESH,
        data: record,
        depth: 0,
        draft: !isLive,
    });
    records.set(`${collection} ${key}`, Number(id));
    if (state?.kind === 'planned') {
        await payload.create({
            collection: 'payload-jobs',
            data: {
                input: {
                    doc: { relationTo: collection, value: String(id) },
                    type: 'publish',
                },
                taskSlug: 'schedulePublish',
                waitUntil: dateOf(state.publishAt).toISOString(),
            },
            depth: 0,
        });
    }
}

function addressOf(address: string): string {
    return address === '/' ? address : address.replaceAll(/^\/|\/$/g, '');
}

function fieldsOf(
    known: readonly { readonly fields: Field[]; readonly slug: string }[],
    slug: string,
): Field[] {
    const found = known.find((one) => one.slug === slug);
    if (found === undefined) {
        throw new Error(`Payload has no ${slug}.`);
    }
    return found.fields;
}

async function findPhotos(): Promise<void> {
    const { docs } = await payload.find({
        collection: 'media',
        depth: 0,
        pagination: false,
    });
    for (const { key } of photos) {
        const photo = docs.find(({ oldAddress }) =>
            oldAddress?.endsWith(`/${photoFile(key)}`),
        );
        if (photo === undefined) {
            throw new Error(`The site has no photo ${key}.`);
        }
        records.set(`media ${key}`, photo.id);
    }
}

async function makeRecords(): Promise<void> {
    for (const { address, key, name, searchTitle } of topics) {
        const meta = { title: searchTitle };
        await make('topics', key, { address, meta, name }, null);
    }
    for (const { key, name } of questionGroups) {
        await make('question-groups', key, { name }, null);
    }
    for (const { answer, group, key, question } of questions) {
        await make('questions', key, {
            answer: textOf(answer),
            group: await finder.record('question-groups', group),
            question,
        });
    }
    for (const { key, photo, ...quote } of quotes) {
        await make('quotes', key, {
            ...quote,
            photo: photo && (await finder.record('media', photo)),
        });
    }
    for (const article of articles) {
        const { address, key, paragraphs, photo, state, topic } = article;
        await make(
            'articles',
            key,
            {
                address,
                date: dateOf(article.writtenOn).toISOString(),
                photo: await finder.record('media', photo),
                summary: article.summary,
                text: textOf(...paragraphs),
                title: article.title,
                topic: await finder.record('topics', topic),
            },
            state,
        );
    }
}

function needsBlock({ address }: Page): boolean {
    return findRefusal(addressOf(address), []) !== null;
}

async function blocksOf({ blocks: shown }: Page): Promise<Values[]> {
    const rows: Values[] = [];
    for (const { block, ...values } of shown) {
        rows.push({
            ...(await fill(fieldsOf(blocks, block), values, finder)),
            blockType: block,
        });
    }
    return rows;
}

async function makePages(): Promise<void> {
    for (const page of pages) {
        await make(
            'pages',
            page.key,
            {
                address: addressOf(page.address),
                blocks: needsBlock(page) ? await blocksOf(page) : [],
                meta: {
                    description: page.searchDescription,
                    title: page.searchTitle,
                },
                password: page.password,
                photo:
                    page.photo && (await finder.record('media', page.photo)),
                text: textOfPage(page.text),
                title: page.title,
            },
            page.state,
        );
    }
    for (const page of pages.filter((one) => !needsBlock(one))) {
        const data: Values = { blocks: await blocksOf(page) };
        await payload.update({
            collection: 'pages',
            context: NO_REFRESH,
            data,
            depth: 0,
            draft: page.state.kind !== 'published',
            id: await finder.record('pages', page.key),
        });
    }
}

async function fillGlobals(): Promise<void> {
    const wanted = { 'page-links': pageLinks, ...siteTexts };
    for (const { fields, slug } of globals) {
        const values = Object.entries(wanted).find(([name]) => name === slug);
        if (values === undefined) {
            continue;
        }
        const data: Values = {
            ...(await fill(fields, { ...values[1] }, finder)),
            _status: 'published',
        };
        await payload.updateGlobal({
            context: NO_REFRESH,
            data,
            depth: 0,
            slug,
            user: OWNER,
        });
    }
}

async function makeMenus(): Promise<void> {
    for (const { items, place } of menus) {
        const rows = [];
        for (const item of items) {
            const {
                bottomLink,
                items: below,
                photo,
                text,
                to,
                ...shown
            } = item;
            const links = [
                ...(below ?? []),
                ...(bottomLink ? [{ ...bottomLink, atBottom: true }] : []),
            ];
            rows.push({
                ...shown,
                ...(await targetValues(to, finder)),
                children: await Promise.all(
                    links.map(async ({ to: target, ...link }) => ({
                        ...link,
                        ...(await targetValues(target, finder)),
                    })),
                ),
                photo: photo && (await finder.record('media', photo)),
                text,
            });
        }
        await make('menus', place, { items: rows, place });
    }
}

async function goalOf({ to }: (typeof redirects)[number]): Promise<Values> {
    if (to.kind === 'gone') {
        return { type: RedirectTarget.Gone };
    }
    const { kind, ...target } = await targetValues(to, finder);
    if (kind === LinkKind.Page) {
        return {
            reference: { relationTo: 'pages', value: target.page },
            type: RedirectTarget.Content,
        };
    }
    return kind === LinkKind.OwnAddress
        ? { ...target, type: RedirectTarget.OwnAddress }
        : { ...target, shopKind: kind, type: RedirectTarget.Shop };
}

async function makeRedirects(): Promise<void> {
    for (const redirect of redirects) {
        const { from, isOn, kind } = redirect;
        const data: Values = {
            from,
            madeBy: MadeBy.Owner,
            on: isOn,
            to: await goalOf(redirect),
            type:
                kind === 'temporary'
                    ? RedirectPeriod.Temporary
                    : RedirectPeriod.Lasting,
        };
        await payload.create({
            collection: 'redirects',
            context: NO_REFRESH,
            data,
            depth: 0,
        });
    }
}

async function makeMenuDesigns(): Promise<void> {
    for (const { design, name, settings } of menuDesigns) {
        await make('menu-designs', name, {
            [design]: await fill(fieldsOf(designs, design), settings, finder),
            design,
            name,
            on: true,
        });
    }
}

async function tellSite(): Promise<void> {
    const answer = await fetch(
        new URL('/internal/refresh', environment.SITE_URL),
        {
            body: JSON.stringify({ all: true }),
            headers: {
                'content-type': 'application/json',
                'x-site-key': environment.SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        },
    );
    if (!answer.ok) {
        throw new Error(`The site kept its old pages: ${answer.status}.`);
    }
}

await findPhotos();
await makeRecords();
await makePages();
await fillGlobals();
await makeMenus();
await makeRedirects();
await makeMenuDesigns();
await payload.destroy();
await tellSite();
console.log('The shop is filled.');
