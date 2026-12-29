import 'server-only';

import { localizedPath } from '@minomarkt/shared/locale-path';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';
import { getLocale, getTranslations } from 'next-intl/server';
import type { FlattenedField } from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import { ButtonLook } from '~/content/fields/button';
import { FieldView, LinkKind } from '~/content/fields/link';
import {
    CART_PERIOD,
    ONLY_WITH_ADDRESS_SEARCH,
    ONLY_WITH_SMS,
} from '~/content/utilities/words-in-text';
import {
    localPathsOf,
    typedAddressIn,
    wordsPerPath,
} from '~/features/addresses/menu-places';
import { cartPeriod } from '~/lib/cart-period';
import { routes } from '~/lib/routes';

import { readCartDays } from './cart-days';
import { photoOf, recordFrom, type RecordView } from './content-parts';
import { readServicesOn } from './services-on';
import { readMenu, readSettings } from './shop';

export type ContentValues = Readonly<Record<string, unknown>>;

export interface ContentBlock extends ContentValues {
    readonly blockType: string;
    readonly id: string;
}

export interface LinkView {
    readonly address: string;
    readonly id: string | null;
    readonly kind: LinkKind;
    readonly look: ButtonLook | null;
    readonly newTab: boolean;
    readonly text: string;
}

export interface TextNode {
    readonly [key: string]: unknown;
    readonly children?: TextNode[] | undefined;
    readonly type: string;
}

export interface TextView {
    readonly root: TextNode;
}

export type FieldsOfBlock = (
    slug: string,
) => readonly FlattenedField[] | undefined;

const COLLECTION_OF = {
    [LinkKind.Article]: 'articles',
    [LinkKind.File]: 'media',
    [LinkKind.Page]: 'pages',
} as const;

const Values = z.record(z.string(), z.unknown());

const Row = z.looseObject({ id: z.unknown().optional() });

const LinkValues = z.object({
    article: z.unknown().optional(),
    category: z.string().nullish(),
    dish: z.string().nullish(),
    file: z.unknown().optional(),
    kind: z.enum(LinkKind).nullish(),
    look: z.enum(ButtonLook).nullish(),
    newTab: z.boolean().nullish(),
    package: z.string().nullish(),
    page: z.unknown().optional(),
    text: z.string().nullish(),
    url: z.string().nullish(),
});

const Relation = z.object({
    relationTo: z.string(),
    value: z.unknown().optional(),
});

const TextLink = z.object({
    doc: Relation.nullish(),
    linkType: z.string().nullish(),
    newTab: z.boolean().nullish(),
    url: z.string().nullish(),
});

const Node: z.ZodType<TextNode> = z.looseObject({
    get children() {
        return z.array(Node).optional();
    },
    type: z.string(),
});

const Text = z.object({ root: Node });

const WordsFromSettings = z.object({ blockType: z.literal(CART_PERIOD) });

const OnlyWithService = z.object({
    blockType: z.enum([ONLY_WITH_ADDRESS_SEARCH, ONLY_WITH_SMS]),
});

const SERVICE_OF = {
    [ONLY_WITH_ADDRESS_SEARCH]: 'addressSearch',
    [ONLY_WITH_SMS]: 'sms',
} as const;

async function shopAddress(
    kind:
        | typeof LinkKind.Category
        | typeof LinkKind.Dish
        | typeof LinkKind.Package,
    id: string,
): Promise<string | null> {
    const menu = await readMenu();
    if (isProblem(menu)) {
        return null;
    }
    const items = {
        [LinkKind.Category]: menu.categories,
        [LinkKind.Dish]: menu.dishes,
        [LinkKind.Package]: menu.packages,
    }[kind];
    const item = items.find((one) => one.id === id);
    return item === undefined ? null : routes[kind](item);
}

const REVIEW_LINK_OF = {
    [LinkKind.ReviewGrill]: 'googleUrl',
    [LinkKind.ReviewShop]: 'shopGoogleUrl',
} as const;

async function reviewAddress(
    kind: keyof typeof REVIEW_LINK_OF,
): Promise<string | null> {
    const settings = await readSettings();
    return isProblem(settings)
        ? null
        : settings.reviews[REVIEW_LINK_OF[kind]] || null;
}

const readLocalPaths = cache(async (): Promise<ReadonlyMap<string, string>> => {
    const locale = await getLocale();
    if (locale === DEFAULT_LOCALE) {
        return new Map();
    }
    const [{ readArticles }, { readPages }] = await Promise.all([
        import('./content/articles'),
        import('./content/page-list'),
    ]);
    const [articles, menu, pages] = await Promise.all([
        readArticles(),
        readMenu(),
        readPages(),
    ]);
    const paths = [...articles, ...pages].flatMap((page) => page.paths ?? []);
    return new Map([
        ...wordsPerPath(paths, locale),
        ...(isProblem(menu) ? [] : localPathsOf(menu, locale)),
    ]);
});

async function typedAddress(
    address: string | null | undefined,
): Promise<string | null> {
    return address ? typedAddressIn(address, await readLocalPaths()) : null;
}

async function targetOf(
    link: z.infer<typeof LinkValues>,
): Promise<{ address: string | null; id: string | null }> {
    switch (link.kind) {
        case LinkKind.Page:
        case LinkKind.Article:
        case LinkKind.File: {
            const record = recordFrom(
                COLLECTION_OF[link.kind],
                link[link.kind],
            );
            return { address: record?.address ?? null, id: record?.id ?? null };
        }
        case LinkKind.Dish:
        case LinkKind.Category:
        case LinkKind.Package: {
            const id = link[link.kind] ?? null;
            return {
                address: id === null ? null : await shopAddress(link.kind, id),
                id,
            };
        }
        case LinkKind.ReviewGrill:
        case LinkKind.ReviewShop: {
            return { address: await reviewAddress(link.kind), id: null };
        }
        case LinkKind.OwnAddress: {
            return { address: await typedAddress(link.url), id: null };
        }
        default: {
            return { address: null, id: null };
        }
    }
}

export async function linkFrom(value: unknown): Promise<LinkView | null> {
    const link = LinkValues.safeParse(value);
    if (!link.success || !link.data.kind) {
        return null;
    }
    const { address, id } = await targetOf(link.data);
    return address === null
        ? null
        : {
              address,
              id,
              kind: link.data.kind,
              look: link.data.look ?? null,
              newTab: link.data.newTab === true,
              text: link.data.text ?? '',
          };
}

async function viewOfTextLink(
    node: TextNode,
    children: TextNode[],
): Promise<TextNode[]> {
    const { doc, linkType, newTab, url } = TextLink.parse(node.fields);
    const address =
        linkType === 'internal'
            ? doc && recordFrom(doc.relationTo, doc.value)?.address
            : await typedAddress(url);
    return address
        ? [
              {
                  ...node,
                  children,
                  fields: {
                      linkType: 'custom',
                      newTab: newTab === true,
                      url: localizedPath(address, await getLocale()),
                  },
              },
          ]
        : children;
}

async function wordsFromSettings({ fields }: TextNode): Promise<TextNode[]> {
    return WordsFromSettings.safeParse(fields).success
        ? [
              {
                  detail: 0,
                  format: 0,
                  mode: 'normal',
                  style: '',
                  text: cartPeriod(
                      await readCartDays(),
                      await getTranslations('common'),
                  ),
                  type: 'text',
                  version: 1,
              },
          ]
        : [];
}

async function isLeftOut(children: readonly TextNode[]): Promise<boolean> {
    const needed = children.flatMap(({ fields }) => {
        const mark = OnlyWithService.safeParse(fields);
        return mark.success ? [SERVICE_OF[mark.data.blockType]] : [];
    });
    if (needed.length === 0) {
        return false;
    }
    const services = await readServicesOn();
    return needed.map((name) => services[name]).includes(false);
}

function linkToFile(value: unknown): TextNode[] {
    const file = recordFrom('media', value);
    if (!file?.address) {
        return [];
    }
    const name = {
        detail: 0,
        format: 0,
        mode: 'normal',
        style: '',
        text: file.name,
        type: 'text',
        version: 1,
    };
    const link = {
        children: [name],
        fields: { linkType: 'custom', newTab: false, url: file.address },
        type: 'link',
        version: 3,
    };
    return [{ children: [link], type: 'paragraph', version: 1 }];
}

async function viewOfNode(
    node: TextNode,
    fieldsOfBlock: FieldsOfBlock,
): Promise<TextNode[]> {
    if (node.type === 'upload') {
        const value = photoOf(node.value);
        return value === null ? linkToFile(node.value) : [{ ...node, value }];
    }
    if (node.type === 'block') {
        const block = await viewOfBlock(node.fields, fieldsOfBlock);
        return block === null ? [] : [{ ...node, fields: block }];
    }
    if (node.type === 'inlineBlock') {
        return wordsFromSettings(node);
    }
    if (node.children === undefined) {
        return [node];
    }
    if (await isLeftOut(node.children)) {
        return [];
    }
    const children = await viewOfNodes(node.children, fieldsOfBlock);
    return node.type === 'link' || node.type === 'autolink'
        ? viewOfTextLink(node, children)
        : [{ ...node, children }];
}

async function viewOfNodes(
    nodes: readonly TextNode[],
    fieldsOfBlock: FieldsOfBlock,
): Promise<TextNode[]> {
    const views = await Promise.all(
        nodes.map((node) => viewOfNode(node, fieldsOfBlock)),
    );
    return views.flat();
}

export async function textFrom(
    value: unknown,
    fieldsOfBlock: FieldsOfBlock,
): Promise<TextView | null> {
    if (value === null || value === undefined) {
        return null;
    }
    const { root } = Text.parse(value);
    const children = await viewOfNodes(root.children ?? [], fieldsOfBlock);
    return { root: { ...root, children } };
}

function viewOfRelation(
    relationTo: string | readonly string[],
    value: unknown,
): RecordView | null {
    if (typeof relationTo === 'string') {
        return recordFrom(relationTo, value);
    }
    const relation = Relation.safeParse(value);
    return relation.success
        ? recordFrom(relation.data.relationTo, relation.data.value)
        : null;
}

function eachOf<View>(
    value: unknown,
    view: (one: unknown) => View | null,
): View[] {
    return Array.isArray(value)
        ? value.map(view).filter((one) => one !== null)
        : [];
}

async function viewOfBlock(
    row: unknown,
    fieldsOfBlock: FieldsOfBlock,
): Promise<ContentBlock | null> {
    const block = z
        .looseObject({ blockType: z.string(), id: z.string() })
        .parse(row);
    const fields = fieldsOfBlock(block.blockType);
    return fields === undefined
        ? null
        : {
              ...(await viewOf(fields, block, fieldsOfBlock)),
              blockType: block.blockType,
              id: block.id,
          };
}

export async function viewOfBlocks(
    rows: readonly unknown[],
    fieldsOfBlock: FieldsOfBlock,
): Promise<ContentBlock[]> {
    const views = await Promise.all(
        rows.map((row) => viewOfBlock(row, fieldsOfBlock)),
    );
    return views.filter((view) => view !== null);
}

async function viewOfField(
    field: FlattenedField,
    value: unknown,
    fieldsOfBlock: FieldsOfBlock,
): Promise<unknown> {
    switch (field.type) {
        case 'group':
        case 'tab': {
            return field.custom?.view === FieldView.Link
                ? linkFrom(value)
                : viewOf(field.flattenedFields, value ?? {}, fieldsOfBlock);
        }
        case 'array': {
            return Promise.all(
                z
                    .array(Row)
                    .parse(value ?? [])
                    .map(async (row) => ({
                        ...(await viewOf(
                            field.flattenedFields,
                            row,
                            fieldsOfBlock,
                        )),
                        id: row.id,
                    })),
            );
        }
        case 'blocks': {
            return viewOfBlocks(
                z.array(z.unknown()).parse(value ?? []),
                fieldsOfBlock,
            );
        }
        case 'richText': {
            return textFrom(value, fieldsOfBlock);
        }
        case 'upload': {
            return field.hasMany === true
                ? eachOf(value, photoOf)
                : photoOf(value);
        }
        case 'relationship': {
            return field.hasMany === true
                ? eachOf(value, (one) => viewOfRelation(field.relationTo, one))
                : viewOfRelation(field.relationTo, value);
        }
        default: {
            return value ?? null;
        }
    }
}

export async function viewOf(
    fields: readonly FlattenedField[],
    values: unknown,
    fieldsOfBlock: FieldsOfBlock,
): Promise<ContentValues> {
    const known = Values.parse(values);
    const shown = fields.filter((field) => field.hidden !== true);
    return Object.fromEntries(
        await Promise.all(
            shown.map(
                async (field) =>
                    [
                        field.name,
                        await viewOfField(
                            field,
                            known[field.name],
                            fieldsOfBlock,
                        ),
                    ] as const,
            ),
        ),
    );
}
