import { SYNONYMS } from './synonyms.ts';

export const MEATS: Readonly<
    Record<string, readonly [string, ...string[]]>
> = {
    kip: ['kip', 'kippen'],
    kalkoen: ['kalkoen'],
    kalf: ['kalfs'],
    lam: ['lams'],
    rund: ['runder', 'rund'],
    tonijn: ['tonijn'],
};

export const PARTS: readonly string[] = [
    'shoarma',
    'doner',
    'gyros',
    'filet',
    'burgers',
    'burger',
    'spareribs',
    'nuggets',
    'bout',
    'koteletten',
    'sate',
    'sis',
    'salade',
    'gehakt',
    'bacon',
    'ham',
    'biefstuk',
    'saus',
    'drank',
    'water',
    'vleugels',
    'schotel',
    'pizza',
    'box',
    'mix',
    'topping',
];

const DISHES: readonly string[] = [
    'schotel',
    'burger',
    'wrap',
    'broodje',
    'pizza',
    'kapsalon',
    'salade',
];

const LONGEST_SHORT_PART = 3;
const ACCENTS = /\p{Mark}+/gu;
const OTHER_SIGNS = /[^a-z0-9]+/;

export interface SplitWord {
    readonly parts: readonly string[];
    readonly stem: string;
}

export interface ExtraWords {
    readonly parts: readonly string[];
    readonly others: readonly string[];
}

export function isShortPart(word: string): boolean {
    return word.length <= LONGEST_SHORT_PART && PARTS.includes(word);
}

function meatOf(word: string): string | null {
    const found = Object.entries(MEATS).find(
        ([meat, forms]) => word === meat || forms.includes(word),
    );
    return found?.[0] ?? null;
}

export function splitWord(word: string): SplitWord {
    const part = PARTS.find(
        (candidate) => word !== candidate && word.endsWith(candidate),
    );
    if (part === undefined) {
        return { parts: [], stem: word };
    }
    const { parts, stem } = splitWord(word.slice(0, -part.length));
    const isKnown = PARTS.includes(stem);
    if (
        part.length <= LONGEST_SHORT_PART &&
        parts.length === 0 &&
        !isKnown &&
        meatOf(stem) === null
    ) {
        return { parts: [], stem: word };
    }
    const isLongPart = isKnown && !isShortPart(stem);
    return { parts: [part, ...parts, ...(isLongPart ? [stem] : [])], stem };
}

function wordsOf(text: string): string[] {
    const plain = text
        .normalize('NFD')
        .replace(ACCENTS, '')
        .replaceAll('ı', 'i')
        .toLowerCase();
    return [...new Set(plain.split(OTHER_SIGNS).filter(Boolean))];
}

function joinedWords(
    meats: readonly string[],
    found: readonly string[],
): string[] {
    return Object.entries(MEATS)
        .filter(([meat]) => meats.includes(meat))
        .flatMap(([, [form]]) =>
            DISHES.filter((dish) => found.includes(dish)).map(
                (dish) => `${form}${dish}`,
            ),
        );
}

function extraWords(words: readonly string[], isName: boolean): ExtraWords {
    const split = words.map(splitWord);
    const parts = split.flatMap((word) => word.parts);
    const meats = split.flatMap(({ stem }) => meatOf(stem) ?? []);
    const found = [...words, ...parts, ...meats];
    const joined = isName ? joinedWords(meats, found) : [];
    const text = ` ${[...found, ...joined].join(' ')} `;
    const synonyms = SYNONYMS.filter((synonym) =>
        synonym.found.some((word) => text.includes(` ${word} `)),
    ).map(({ term }) => term);

    const newParts = new Set(
        split.flatMap((word) => (isShortPart(word.stem) ? [] : word.parts)),
    ).difference(new Set(words));
    const others = new Set([...parts, ...meats, ...joined, ...synonyms])
        .difference(new Set(words))
        .difference(newParts);
    return { parts: [...newParts], others: [...others] };
}

export function wordsOfName(name: string): ExtraWords {
    return extraWords(wordsOf(name), true);
}

export function wordsOfText(text: string): ExtraWords {
    return extraWords(wordsOf(text), false);
}
