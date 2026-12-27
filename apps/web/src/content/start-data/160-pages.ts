import {
    type Page,
    type PageBlock,
    pageLinks,
    pages,
    redirects,
    siteTexts,
    unknownAddresses,
} from '@minomarkt/infra/start-data/data/pages';
import { Role } from '@minomarkt/shared/values/people';
import type { GlobalSlug, Payload } from 'payload';

import { findRefusal } from '~/content/fields/address';
import { LinkKind } from '~/content/fields/link';
import { NO_REFRESH } from '~/content/hooks/refresh';
import { blocks } from '~/content/lists/blocks';
import { globals } from '~/content/lists/globals';
import {
    MadeBy,
    RedirectPeriod,
    RedirectTarget,
} from '~/content/redirect-values';
import { STAFF_STRATEGY } from '~/content/sign-in/strategy';

import {
    namesOfBlock,
    namesOfFooter,
    namesOfPackagesPage,
} from './block-names';
import { type Finder, makeFinder, orSkip, pageAddressOf } from './finder';
import { textOfPage } from './page-text';
import {
    dateOf,
    ensure,
    ensureInState,
    findOne,
    load,
    tellSkipped,
} from './tools';
import { fill, targetValues } from './values';

const OWNER = {
    _strategy: STAFF_STRATEGY,
    collection: 'users',
    id: 0,
    role: Role.Owner,
} as const;

const GLOBALS = [
    ['error-pages', siteTexts.errorPages],
    ['footer', namesOfFooter(siteTexts.footer)],
    ['packages-page', namesOfPackagesPage(siteTexts.packagesPage)],
    ['site', siteTexts.site],
] as const;

async function blockValues(shown: PageBlock, title: string, finder: Finder) {
    const slug = shown.block;
    const what = `blok ${slug} op ${title}`;
    const block = blocks.find((one) => one.slug === slug);
    if (block === undefined) {
        tellSkipped(`${what}, want dat blok is er nog niet`);
        return null;
    }
    const filled = await orSkip(what, () =>
        fill(block.fields, namesOfBlock(shown), finder),
    );
    if (filled !== null && filled.left.length > 0) {
        tellSkipped(`${filled.left.join(', ')} van ${what}, zonder veld`);
    }
    return filled && { ...filled.values, blockType: slug };
}

async function blocksOf(page: Page, finder: Finder) {
    const rows = [];
    for (const block of page.blocks) {
        const values = await blockValues(block, page.title, finder);
        rows.push(...(values === null ? [] : [values]));
    }
    return rows;
}

async function ensurePage(
    payload: Payload,
    page: Page,
    finder: Finder,
): Promise<void> {
    const address = pageAddressOf(page.address);
    const needsBlock = findRefusal(address, []) !== null;
    const blocksNow = needsBlock ? await blocksOf(page, finder) : [];
    if (needsBlock && findRefusal(address, blocksNow) !== null) {
        tellSkipped(`pagina ${page.title}, want zijn blok is er nog niet`);
        return;
    }
    await ensureInState(
        payload,
        'pages',
        { address: { equals: address } },
        {
            address,
            blocks: blocksNow,
            meta: {
                description: page.searchDescription,
                title: page.searchTitle,
            },
            password: page.password,
            photo: page.photo && (await finder.record('media', page.photo)),
            text: textOfPage(page.text),
            title: page.title,
        },
        page.state,
    );
}

async function fillPage(
    payload: Payload,
    page: Page,
    finder: Finder,
): Promise<void> {
    const address = pageAddressOf(page.address);
    const known = await findOne(payload, 'pages', {
        address: { equals: address },
    });
    const before: unknown = known?.blocks;
    if (
        known === undefined ||
        !Array.isArray(before) ||
        before.length >= page.blocks.length
    ) {
        return;
    }
    const rows = await blocksOf(page, finder);
    if (rows.length > before.length) {
        await payload.update({
            collection: 'pages',
            context: NO_REFRESH,
            data: { blocks: rows },
            depth: 0,
            draft: page.state.kind !== 'published',
            id: known.id,
        });
    }
}

async function fillGlobal(
    payload: Payload,
    slug: GlobalSlug,
    data: object,
    finder: Finder,
): Promise<void> {
    const global = globals.find((one) => one.slug === slug);
    if (global === undefined) {
        tellSkipped(`${slug}, want dat onderdeel is er nog niet`);
        return;
    }
    const { createdAt } = await payload.findGlobal({ depth: 0, slug });
    if (createdAt) {
        return;
    }
    const filled = await orSkip(slug, () =>
        fill(global.fields, { ...data }, finder),
    );
    if (filled === null) {
        return;
    }
    if (filled.left.length > 0) {
        tellSkipped(`${filled.left.join(', ')} van ${slug}, zonder veld`);
    }
    const values: Record<string, unknown> = {
        ...filled.values,
        _status: 'published',
    };
    await payload.updateGlobal({
        context: NO_REFRESH,
        data: values,
        depth: 0,
        slug,
        user: OWNER,
    });
}

async function goalOf(
    to: (typeof redirects)[number]['to'],
    finder: Finder,
): Promise<object> {
    if (to.kind === 'gone') {
        return { type: RedirectTarget.Gone };
    }
    const { kind, ...target } = await targetValues(to, finder);
    if (kind === LinkKind.Page || kind === LinkKind.Article) {
        return {
            reference: {
                relationTo: kind === LinkKind.Page ? 'pages' : 'articles',
                value: target.page ?? target.article,
            },
            type: RedirectTarget.Content,
        };
    }
    return kind === LinkKind.OwnAddress
        ? { ...target, type: RedirectTarget.OwnAddress }
        : { ...target, shopKind: kind, type: RedirectTarget.Shop };
}

async function ensureRedirect(
    payload: Payload,
    { from, isOn, kind, to }: (typeof redirects)[number],
    finder: Finder,
): Promise<void> {
    await ensure(
        payload,
        'redirects',
        { from: { equals: from } },
        {
            from,
            madeBy: MadeBy.Owner,
            on: isOn,
            to: await goalOf(to, finder),
            type:
                kind === 'temporary'
                    ? RedirectPeriod.Temporary
                    : RedirectPeriod.Lasting,
        },
    );
}

await load(async (payload) => {
    const finder = await makeFinder(payload);
    for (const page of pages) {
        await ensurePage(payload, page, finder);
    }
    for (const page of pages) {
        await fillPage(payload, page, finder);
    }
    await fillGlobal(payload, 'page-links', pageLinks, finder);
    for (const [slug, data] of GLOBALS) {
        await fillGlobal(payload, slug, data, finder);
    }
    for (const redirect of redirects) {
        await orSkip(`doorverwijzing ${redirect.from}`, () =>
            ensureRedirect(payload, redirect, finder),
        );
    }
    for (const { address, firstSeen, lastSeen, times } of unknownAddresses) {
        await ensure(
            payload,
            'unknown-addresses',
            { address: { equals: address } },
            {
                address,
                firstSeen: dateOf(firstSeen).toISOString(),
                lastSeen: dateOf(lastSeen).toISOString(),
                times,
            },
        );
    }
});
