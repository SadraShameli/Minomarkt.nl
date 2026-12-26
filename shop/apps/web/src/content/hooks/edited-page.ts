import type { FieldHook, Payload } from 'payload';
import * as z from 'zod';

import { HOME_ADDRESS } from '~/content/fields/address';
import { EditedPage } from '~/content/page-field-rules';
import { PAGE_LINKS, PageLink } from '~/content/page-link-list';

const PAGES = 'pages';
const SPLIT_CONTENT = 'split-content';

const Id = z.union([z.number(), z.string()]);
type Id = z.infer<typeof Id>;

const IdOrPage = z.union([Id, z.object({ id: Id }).transform(({ id }) => id)]);

const Page = z.object({ address: z.string().nullish(), id: Id });
type Page = z.infer<typeof Page>;

const ChosenPages = z.record(z.string(), z.unknown());

const SplitContent = z.object({
    blockType: z.literal(SPLIT_CONTENT),
    button: z.object({
        kind: z.string(),
        page: IdOrPage.nullish(),
    }),
});

export type LinkedPages = ReadonlyMap<PageLink, Id>;

export async function readLinkedPages(payload: Payload): Promise<LinkedPages> {
    const chosen = ChosenPages.parse(
        await payload.findGlobal({ depth: 0, slug: 'page-links' }),
    );
    const ids = Object.values(PageLink).flatMap((link) => {
        const id = IdOrPage.safeParse(chosen[link]);
        return id.success ? [[link, id.data] as const] : [];
    });
    if (ids.length === 0) {
        return new Map();
    }
    const { docs } = await payload.find({
        collection: PAGES,
        depth: 0,
        pagination: false,
        select: { address: true },
        where: {
            _status: { equals: 'published' },
            id: { in: ids.map(([, id]) => id) },
        },
    });
    const live = new Set(docs.map(({ id }) => id));
    return new Map(ids.filter(([, id]) => live.has(id)));
}

export function editedPageOf(
    { address, id }: Page,
    linked: LinkedPages,
): EditedPage | null {
    if (address === HOME_ADDRESS) {
        return EditedPage.Home;
    }
    const links = Object.values(PageLink);
    return (
        links.find((link) => linked.get(link) === id) ??
        links.find(
            (link) =>
                !linked.has(link) &&
                PAGE_LINKS[link].usualAddress === address,
        ) ??
        null
    );
}

export function isShopPart(
    block: unknown,
    isCatering: (page: Id) => boolean,
): boolean {
    const split = SplitContent.safeParse(block);
    if (!split.success) {
        return false;
    }
    const { kind, page } = split.data.button;
    return kind !== 'page' || (page != null && !isCatering(page));
}

export const markEditedPage: FieldHook = async ({
    collection,
    data,
    req,
    siblingData,
}) => {
    const page = Page.safeParse(data);
    if (!req.user || collection?.slug !== PAGES || !page.success) {
        return undefined;
    }
    const known = req.context as { linkedPages?: Promise<LinkedPages> };
    known.linkedPages ??= readLinkedPages(req.payload);
    const linked = await known.linkedPages;
    const edited = editedPageOf(page.data, linked);
    if (edited !== EditedPage.Home) {
        return edited;
    }
    const catering =
        linked.get(PageLink.Catering) ?? (await findCatering(req.payload));
    return isShopPart(siblingData, (id) => id === catering)
        ? EditedPage.HomeShopPart
        : edited;
};

async function findCatering(payload: Payload): Promise<Id | null> {
    const { docs } = await payload.find({
        collection: PAGES,
        depth: 0,
        limit: 1,
        select: { address: true },
        where: {
            address: { equals: PAGE_LINKS[PageLink.Catering].usualAddress },
        },
    });
    return docs[0]?.id ?? null;
}
