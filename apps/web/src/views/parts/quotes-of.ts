import * as z from 'zod';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import type { ContentValues } from '~/server/content-view';
import { type QuoteView, readQuotes } from '~/server/content/quotes-and-logos';

import { RecordValue } from './block-values';

const PICTOGRAMS =
    /(?:\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}]|\u200D|\uFE0F)+/gu;
const SPACES = /\s+/g;

const QuotesBlock = z.object({ quotes: z.array(RecordValue) });

export interface ShownQuote {
    readonly id: string;
    readonly name: string;
    readonly photo: PhotoView | null;
    readonly role: string;
    readonly text: string;
}

function plain(text: string): string {
    return text.replace(PICTOGRAMS, ' ').replace(SPACES, ' ').trim();
}

function shownQuote({ id, name, photo, role, text }: QuoteView): ShownQuote[] {
    const quote = {
        id,
        name: name.trim(),
        photo,
        role:
            role.trim().toLowerCase() === name.trim().toLowerCase()
                ? ''
                : role.trim(),
        text: plain(text),
    };
    return quote.name === '' || quote.text === '' ? [] : [quote];
}

export async function quotesOf(block: ContentValues): Promise<ShownQuote[]> {
    const chosen = QuotesBlock.parse(block).quotes;
    const all = await readQuotes();
    const quotes =
        chosen.length === 0
            ? all
            : chosen.flatMap(
                  ({ id }) => all.find((quote) => quote.id === id) ?? [],
              );
    return quotes.flatMap(shownQuote);
}
