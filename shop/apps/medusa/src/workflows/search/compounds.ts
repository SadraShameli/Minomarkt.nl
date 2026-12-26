import type {
    Algoliasearch,
    BatchDictionaryEntriesRequest,
    DictionaryEntry,
} from 'algoliasearch';
import { z } from 'zod';

import { openAlgolia } from '../../modules/algolia/client.ts';
import { isShortPart, MEATS, PARTS, splitWord } from './dish-words.ts';
import { SYNONYMS } from './synonyms.ts';

const DICTIONARY = 'compounds';
const LANGUAGE = 'nl';
const OUR_PREFIX = 'mino-';
const ENTRIES_AT_ONCE = 1000;

export const Compound = z.object({
    word: z.string(),
    decomposition: z.array(z.string()).min(1),
});
export type Compound = z.infer<typeof Compound>;

function compoundOf(word: string): Compound | null {
    const { parts, stem } = splitWord(word);
    if (parts.length === 0) {
        return null;
    }
    if (isShortPart(stem)) {
        return { word, decomposition: [word] };
    }
    const rest = parts.toReversed();
    return {
        word,
        decomposition: rest[0] === stem ? rest : [stem, ...rest],
    };
}

function menuWords(): string[] {
    const beginnings = [
        ...Object.values(MEATS).flat(),
        ...PARTS.filter((part) => !isShortPart(part)),
    ];
    const joined = beginnings.flatMap((beginning) =>
        PARTS.filter((part) => part !== beginning).map(
            (part) => `${beginning}${part}`,
        ),
    );
    const typed = SYNONYMS.flatMap(({ term, found }) => [term, ...found]);
    return [
        ...new Set([
            ...joined,
            ...typed.filter((words) => !words.includes(' ')),
        ]),
    ];
}

export const COMPOUNDS: Compound[] = menuWords().flatMap(
    (word) => compoundOf(word) ?? [],
);

function entryOf({ decomposition, word }: Compound): DictionaryEntry {
    return {
        objectID: `${OUR_PREFIX}${word}`,
        language: LANGUAGE,
        word,
        decomposition,
    };
}

function isSame(one: DictionaryEntry, other: DictionaryEntry): boolean {
    return (
        one.word === other.word &&
        one.decomposition?.join(' ') === other.decomposition?.join(' ')
    );
}

async function readOurEntries(
    client: Algoliasearch,
): Promise<DictionaryEntry[]> {
    const ours: DictionaryEntry[] = [];
    let page = 0;
    let pages = 1;
    while (page < pages) {
        const answer = await client.searchDictionaryEntries({
            dictionaryName: DICTIONARY,
            searchDictionaryEntriesParams: {
                query: '',
                language: LANGUAGE,
                page,
                hitsPerPage: ENTRIES_AT_ONCE,
            },
        });
        ours.push(
            ...answer.hits.filter(({ objectID }) =>
                objectID.startsWith(OUR_PREFIX),
            ),
        );
        pages = answer.nbPages;
        page += 1;
    }
    return ours;
}

async function change(
    client: Algoliasearch,
    requests: BatchDictionaryEntriesRequest[],
): Promise<void> {
    if (requests.length === 0) {
        return;
    }
    const { taskID } = await client.batchDictionaryEntries({
        dictionaryName: DICTIONARY,
        batchDictionaryEntriesParams: { requests },
    });
    await client.waitForAppTask({ taskID });
}

function remove({
    objectID,
}: DictionaryEntry): BatchDictionaryEntriesRequest {
    return { action: 'deleteEntry', body: { objectID } };
}

export async function writeCompounds(
    client: Algoliasearch,
    compounds: readonly Compound[],
): Promise<void> {
    const current = new Map(
        (await readOurEntries(client)).map((entry) => [entry.objectID, entry]),
    );
    const wanted = compounds.map(entryOf);
    const wantedIds = new Set(wanted.map(({ objectID }) => objectID));
    await change(client, [
        ...[...current.values()]
            .filter(({ objectID }) => !wantedIds.has(objectID))
            .map(remove),
        ...wanted
            .filter((entry) => {
                const found = current.get(entry.objectID);
                return found === undefined || !isSame(found, entry);
            })
            .map((body) => ({ action: 'addEntry' as const, body })),
    ]);
}

export async function countCompounds(): Promise<number | null> {
    const client = await openAlgolia();
    return client === null ? null : (await readOurEntries(client)).length;
}

export async function forgetCompounds(): Promise<number | null> {
    const client = await openAlgolia();
    if (client === null) {
        return null;
    }
    const entries = await readOurEntries(client);
    await change(client, entries.map(remove));
    return entries.length;
}
