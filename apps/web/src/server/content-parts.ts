import 'server-only';

import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import {
    photoFromMedia,
    type PhotoView,
} from '~/content/utilities/photo-from-media';

import { addressOf } from './content-address';
import type { TextNode } from './content-view';
import { showsDrafts } from './drafts';

export interface RecordView {
    readonly address: string | null;
    readonly id: string;
    readonly name: string;
}

export const RECORD_FIELDS = {
    articles: { _status: true, address: true, title: true },
    logos: { _status: true, name: true },
    'menu-designs': { _status: true, name: true },
    pages: { _status: true, address: true, title: true },
    'question-groups': { name: true },
    questions: { _status: true, question: true },
    quotes: { _status: true, name: true },
    topics: { address: true, name: true },
} as const;

const PUBLISHED = 'published';
const WITHIN_A_LINE: ReadonlySet<string> = new Set(['autolink', 'link']);
const KIND_OF_COLLECTION: Readonly<
    Record<
        string,
        typeof LinkKind.Article | typeof LinkKind.File | typeof LinkKind.Page
    >
> = {
    articles: LinkKind.Article,
    media: LinkKind.File,
    pages: LinkKind.Page,
};

const PublicRecord = z.object({
    _status: z.string().nullish(),
    address: z.string().nullish(),
    filename: z.string().nullish(),
    id: z.number(),
    name: z.string().nullish(),
    question: z.string().nullish(),
    title: z.string().nullish(),
});

export function recordFrom(
    collection: string,
    value: unknown,
): RecordView | null {
    const found = PublicRecord.safeParse(value);
    if (!found.success) {
        return null;
    }
    const { _status, filename, id, name, question, title } = found.data;
    const address = found.data.address ?? filename;
    if (
        _status !== undefined &&
        _status !== PUBLISHED &&
        !showsDrafts(collection)
    ) {
        return null;
    }
    const kind = KIND_OF_COLLECTION[collection];
    return {
        address:
            kind === undefined || !address
                ? (address ?? null)
                : addressOf(kind, address),
        id: String(id),
        name: title ?? name ?? question ?? filename ?? '',
    };
}

export function photoOf(value: unknown): PhotoView | null {
    return typeof value === 'object' ? photoFromMedia(value) : null;
}

export function plainText(node: TextNode): string {
    if (typeof node.text === 'string') {
        return node.text;
    }
    const text = (node.children ?? []).map(plainText).join('');
    return WITHIN_A_LINE.has(node.type) ? text : ` ${text} `;
}
