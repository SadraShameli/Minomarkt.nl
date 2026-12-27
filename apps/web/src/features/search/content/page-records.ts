import { ListGroup, SearchPage } from '@minomarkt/shared/shapes/search';
import type { FlattenedField } from 'payload';
import * as z from 'zod';

import { FieldView, LinkKind } from '~/content/fields/link';
import { addressOf } from '~/server/content-address';

export const SEARCHED_COLLECTIONS = ['pages', 'articles'] as const;

export type SearchedCollection = (typeof SEARCHED_COLLECTIONS)[number];

export type FieldsOf = (slug: string) => readonly FlattenedField[] | undefined;

const PUBLISHED = 'published';
const PRIVATE_BLOCKS: readonly string[] = [
    'account-dashboard',
    'cart',
    'checkout',
];
const BLOCKS_WITHOUT_OWN_TEXT: ReadonlySet<string> = new Set([
    ...PRIVATE_BLOCKS,
    'bundle',
    'company-details',
    'consent-switches',
    'cookie-list',
    'form',
    'google-map',
    'knowledge-base',
    'latest-articles',
    'menu-board',
    'menu-book',
    'ordering-facts',
    'product-overview',
    'product-selection',
    'slider-quote',
]);
const ANCHOR = 'anchor';

const KINDS = {
    articles: { group: ListGroup.Articles, link: LinkKind.Article },
    pages: { group: ListGroup.Pages, link: LinkKind.Page },
} as const;

const Words = z
    .string()
    .nullish()
    .transform((text) => text?.trim() ?? '');
const Rows = z
    .array(z.record(z.string(), z.unknown()))
    .nullish()
    .transform((rows) => rows ?? []);
const Block = z.looseObject({ blockType: z.string() });
const Link = z.object({ text: Words }).nullish();
const HiddenPart = z.object({ isShown: z.literal(false) });

interface TextNode {
    readonly children?: TextNode[];
    readonly fields?: unknown;
    readonly text?: string;
    readonly type: string;
}

const Node: z.ZodType<TextNode> = z.object({
    get children() {
        return z.array(Node).optional();
    },
    fields: z.unknown().optional(),
    text: z.string().optional(),
    type: z.string(),
});

const RichText = z
    .object({ root: Node })
    .nullish()
    .transform((text) => text?.root ?? null);

const Question = z.object({
    _status: z.string().nullish(),
    answer: z.unknown().optional(),
    question: z.string(),
});

const Reach = z.object({
    _status: z.string().nullish(),
    blocks: Rows,
    password: Words,
});

const Source = z.object({
    address: z.string(),
    blocks: Rows,
    id: z.number(),
    meta: z.object({ description: Words }).nullish(),
    photo: z.object({ url: z.string() }).nullish().catch(null),
    summary: Words,
    text: z.unknown().optional(),
    title: z.string(),
    topic: z.object({ name: z.string() }).nullish().catch(null),
});

export function isPublished(document: unknown): boolean {
    return Reach.parse(document)._status === PUBLISHED;
}

export function mayBeFound(document: unknown): boolean {
    const { blocks, password } = Reach.parse(document);
    return (
        password === '' &&
        !blocks.some((block) =>
            PRIVATE_BLOCKS.includes(String(block.blockType)),
        )
    );
}

function wordsOfNode(node: TextNode, fieldsOf: FieldsOf): string {
    if (node.text !== undefined) {
        return node.text;
    }
    if (node.type === 'block') {
        return ` ${wordsOfBlock(node.fields, fieldsOf)} `;
    }
    const words = (node.children ?? [])
        .map((child) => wordsOfNode(child, fieldsOf))
        .join('');
    return node.type === 'link' || node.type === 'autolink'
        ? words
        : ` ${words} `;
}

function wordsOfText(value: unknown, fieldsOf: FieldsOf): string {
    const root = RichText.parse(value);
    return root === null ? '' : wordsOfNode(root, fieldsOf);
}

function wordsOfBlock(value: unknown, fieldsOf: FieldsOf): string {
    const block = Block.parse(value);
    const fields = BLOCKS_WITHOUT_OWN_TEXT.has(block.blockType)
        ? undefined
        : fieldsOf(block.blockType);
    return fields === undefined ? '' : wordsOfFields(fields, block, fieldsOf);
}

function wordsOfQuestions(value: unknown, fieldsOf: FieldsOf): string {
    return [value]
        .flat()
        .flatMap((one) => Question.safeParse(one).data ?? [])
        .filter(({ _status }) => _status === PUBLISHED)
        .map(
            ({ answer, question }) =>
                `${question} ${wordsOfText(answer, fieldsOf)}`,
        )
        .join(' ');
}

function wordsOfField(
    field: FlattenedField,
    value: unknown,
    fieldsOf: FieldsOf,
): string {
    switch (field.type) {
        case 'text':
        case 'textarea': {
            return typeof value === 'string' &&
                field.name !== ANCHOR &&
                field.custom?.shopItems === undefined
                ? value
                : '';
        }
        case 'richText': {
            return wordsOfText(value, fieldsOf);
        }
        case 'group':
        case 'tab': {
            if (field.custom?.view === FieldView.Link) {
                return Link.parse(value)?.text ?? '';
            }
            return HiddenPart.safeParse(value).success
                ? ''
                : wordsOfFields(field.flattenedFields, value ?? {}, fieldsOf);
        }
        case 'array': {
            return Rows.parse(value)
                .map((row) =>
                    wordsOfFields(field.flattenedFields, row, fieldsOf),
                )
                .join(' ');
        }
        case 'blocks': {
            return Rows.parse(value)
                .map((row) => wordsOfBlock(row, fieldsOf))
                .join(' ');
        }
        case 'relationship': {
            return field.relationTo === 'questions'
                ? wordsOfQuestions(value, fieldsOf)
                : '';
        }
        default: {
            return '';
        }
    }
}

function wordsOfFields(
    fields: readonly FlattenedField[],
    values: unknown,
    fieldsOf: FieldsOf,
): string {
    const known = z.record(z.string(), z.unknown()).parse(values);
    return fields
        .filter(({ hidden }) => hidden !== true)
        .map((field) => wordsOfField(field, known[field.name], fieldsOf))
        .join(' ');
}

export function pageRecord(
    collection: SearchedCollection,
    document: unknown,
    fieldsOf: FieldsOf,
): SearchPage {
    const { address, blocks, id, meta, photo, summary, text, title, topic } =
        Source.parse(document);
    const { group, link } = KINDS[collection];
    const words = [
        wordsOfText(text, fieldsOf),
        ...blocks.map((block) => wordsOfBlock(block, fieldsOf)),
    ].join(' ');
    return SearchPage.parse({
        address: addressOf(link, address),
        group,
        id: `${collection}-${id}`,
        image: photo?.url ?? null,
        summary: summary || meta?.description || '',
        text: words.split(/\s+/).filter(Boolean).join(' '),
        title,
        topics: topic ? [topic.name] : [],
    });
}
