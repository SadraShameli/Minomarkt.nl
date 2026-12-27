import {
    type Page,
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
import { type Finder, makeFinder, pageAddressOf } from './finder';
import { textOfPage } from './page-text';
import { dateOf, ensure, ensureInState, findOne, load } from './tools';
import { fillAll, targetValues } from './values';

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

async function blocksOf(page: Page, finder: Finder) {
    const rows = [];
    for (const shown of page.blocks) {
        const values = await fillAll(
            `block ${shown.block}`,
            blocks.find(({ slug }) => slug === shown.block),
            namesOfBlock(shown),
            finder,
        );
        rows.push({ ...values, blockType: shown.block });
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
    await ensureInState(
        payload,
        'pages',
        { address: { equals: address } },
        {
            address,
            blocks: needsBlock ? await blocksOf(page, finder) : [],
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
    const known = await findOne(payload, 'pages', {
        address: { equals: pageAddressOf(page.address) },
    });
    if (
        known === undefined ||
        page.blocks.length === 0 ||
        (known.blocks ?? []).length > 0
    ) {
        return;
    }
    await payload.update({
        collection: 'pages',
        context: NO_REFRESH,
        data: { blocks: await blocksOf(page, finder) },
        depth: 0,
        draft: page.state.kind !== 'published',
        id: known.id,
    });
}

async function fillGlobal(
    payload: Payload,
    slug: GlobalSlug,
    data: object,
    finder: Finder,
): Promise<void> {
    const { createdAt } = await payload.findGlobal({ depth: 0, slug });
    if (createdAt) {
        return;
    }
    const values: Record<string, unknown> = {
        ...(await fillAll(
            `global ${slug}`,
            globals.find((one) => one.slug === slug),
            { ...data },
            finder,
        )),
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
        await ensureRedirect(payload, redirect, finder);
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
