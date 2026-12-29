import { ListGroup } from '@minomarkt/shared/values/search';
import * as z from 'zod/mini';

import { plainText } from '~/lib/plain-words';

import { MARK_END, MARK_START } from './search-client';

const MARKED = new RegExp(`${MARK_START}(.*?)${MARK_END}`, 'gsu');
const HALF = 0.5;

const Hit = z.object({
    _highlightResult: z.optional(
        z.object({ title: z.object({ value: z.string() }) }),
    ),
    excerpt: z.nullish(z.string()),
    group: z.enum(ListGroup),
    image: z.nullish(z.string()),
    objectID: z.string(),
    title: z.string(),
    url: z.string(),
});

export interface NamePart {
    readonly isMarked: boolean;
    readonly text: string;
}

export interface Suggestion {
    readonly address: string;
    readonly excerpt: string;
    readonly group: ListGroup;
    readonly id: string;
    readonly name: string;
    readonly nameParts: readonly NamePart[];
    readonly photo: string | null;
    readonly place: number;
}

export interface SuggestionGroup {
    readonly group: ListGroup;
    readonly items: readonly Suggestion[];
}

interface Edges {
    readonly bottom: number;
    readonly top: number;
}

interface RowEdges extends Edges {
    readonly roomBelowText: number;
}

export function namePartsOf(name: string): NamePart[] {
    return name
        .split(MARKED)
        .map((text, index) => ({ isMarked: index % 2 === 1, text }))
        .filter(({ text }) => text !== '');
}

export function suggestionsFrom(hits: readonly unknown[]): Suggestion[] {
    return hits.flatMap((hit, index) => {
        const read = Hit.safeParse(hit);
        if (!read.success) {
            return [];
        }
        const {
            _highlightResult,
            excerpt,
            group,
            image,
            objectID,
            title,
            url,
        } = read.data;
        return [
            {
                address: url,
                excerpt: excerpt ?? '',
                group,
                id: objectID,
                name: title,
                nameParts: namePartsOf(_highlightResult?.title.value ?? title),
                photo: image ?? null,
                place: index + 1,
            },
        ];
    });
}

export function groupSuggestions(
    suggestions: readonly Suggestion[],
    word: string,
): SuggestionGroup[] {
    const asked = plainText(word.trim());
    const named = suggestions.find(({ name }) => plainText(name) === asked);
    const groups = new Set([
        ...(named ? [named.group] : []),
        ...suggestions.map(({ group }) => group),
    ]);
    return [...groups].map((group) => ({
        group,
        items: suggestions.filter((one) => one.group === group),
    }));
}

function endAtRow(rows: readonly RowEdges[], end: number): number {
    const row = rows.find(({ bottom, top }) => top < end && bottom > end);
    if (row === undefined || row.top === rows[0]?.top) {
        return end;
    }
    const height = row.bottom - row.top;
    const shown = end - row.top;
    if (shown >= height - row.roomBelowText) {
        return end;
    }
    return shown >= height * HALF ? row.top + height * HALF : row.top;
}

export function cutOfList(
    rows: readonly RowEdges[],
    titles: readonly Edges[],
    end: number,
): number {
    const rowEnd = endAtRow(rows, end);
    const lastTop = Math.max(
        ...rows.map(({ top }) => top).filter((top) => top < rowEnd),
    );
    const loneTitle = titles.find(({ top }) => top < rowEnd && top > lastTop);
    const isLone = Number.isFinite(lastTop) && loneTitle !== undefined;
    return Math.max(0, Math.ceil(end - (isLone ? loneTitle.top : rowEnd)));
}
