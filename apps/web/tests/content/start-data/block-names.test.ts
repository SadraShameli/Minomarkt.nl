import { pages, siteTexts } from '@minomarkt/infra/start-data/data/pages';
import { expect, it, vi } from 'vitest';

import { blocks } from '~/content/lists/blocks';
import { designs } from '~/content/lists/designs';
import { globals } from '~/content/lists/globals';
import {
    namesOfBlock,
    namesOfFooter,
    namesOfPackagesPage,
} from '~/content/start-data/block-names';
import type { Finder } from '~/content/start-data/finder';
import { fill } from '~/content/start-data/values';

vi.mock('~/environment', () => ({ environment: { PHOTOS_FOLDER: '/photos' } }));
vi.mock('~/content/start-data/tools', () => ({
    textOf: (...paragraphs: string[]) => ({ paragraphs }),
}));

const finder: Finder = {
    record: () => Promise.resolve(1),
    shopItem: (_, key) => key,
};

const invented = pages.flatMap(({ blocks: shown, title }) =>
    shown.map((block) => [block.block, title, block] as const),
);

it.each(invented)('%s on %s finds a field for every part', async (...given) => {
    const [slug, , block] = given;
    const known = blocks.find((one) => one.slug === slug);
    expect(known, `the site has no block ${slug}`).toBeDefined();
    const { left } = await fill(
        known?.fields ?? [],
        namesOfBlock(block),
        finder,
    );
    expect(left).toEqual([]);
});

it.each([
    ['footer', namesOfFooter(siteTexts.footer)],
    ['packages-page', namesOfPackagesPage(siteTexts.packagesPage)],
])('%s finds a field for every part', async (slug, data) => {
    const global = globals.find((one) => one.slug === slug);
    const { left } = await fill(global?.fields ?? [], data, finder);
    expect(left).toEqual([]);
});

it('has a place for all six menu designs', () => {
    expect(designs.map(({ slug }) => slug).toSorted()).toEqual([
        'classic',
        'creme',
        'grillmenu',
        'menucard',
        'table',
        'trifold',
    ]);
});
