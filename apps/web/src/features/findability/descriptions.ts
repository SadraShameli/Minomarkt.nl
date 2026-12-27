import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { TermKind } from '@minomarkt/shared/values/catalogue';

import { lengthOf } from './titles';

export const LONGEST_DESCRIPTION = 160;
const MOST_WORDS = 30;

const CUT = '…';
const ENDS_SENTENCE = /[.!?…]$/u;
const SPACE = /\s+/u;
const LOOSE_END = /[ ,;:]+$/u;
const PROPER_NAMES: ReadonlySet<string> = new Set([
    'Adana',
    'Griekse',
    'Turkse',
]);

type Place = Pick<CompanyForSite['address'], 'city' | 'locality'>;

const TERM_TEXTS: Readonly<Record<TermKind, (name: string) => string>> = {
    [TermKind.Allergen]: (name) =>
        `Bij deze gerechten is ${name} als allergeen geregistreerd. Neem bij een allergie vóór het bestellen contact met ons op.`,
    [TermKind.Diet]: (name) =>
        `Bekijk gerechten die zijn ingedeeld bij ${name}. Bespreek specifieke dieetwensen vóór het bestellen met ons.`,
    [TermKind.Ingredient]: (name) =>
        `Bekijk gerechten waarbij ${name} als ingrediënt is vermeld. Controleer per gerecht de ingrediënten en beschikbare opties.`,
};

function wordsOf(text: string): string[] {
    return text.split(SPACE).filter((word) => word !== '');
}

function firstWords(text: string): string {
    const words = wordsOf(text);
    const start = words.slice(0, MOST_WORDS).join(' ');
    return words.length > MOST_WORDS ? `${start}${CUT}` : start;
}

function asSentence(text: string): string {
    return ENDS_SENTENCE.test(text) ? text : `${text}.`;
}

function sentenceWithin(text: string, room: number): string {
    const sentence = asSentence(text);
    if (lengthOf(sentence) <= room) {
        return sentence;
    }
    const start = Array.from(text)
        .slice(0, Math.max(0, room - 1))
        .join('');
    const space = start.lastIndexOf(' ');
    const words = start
        .slice(0, space === -1 ? 0 : space)
        .replace(LOOSE_END, '');
    return words === '' ? '' : `${words}${CUT}`;
}

export function inSentence(name: string): string {
    return PROPER_NAMES.has(name.split(' ', 1)[0] ?? '')
        ? name
        : name.toLowerCase();
}

export function dishDescription(
    {
        description,
        name,
        searchDescription,
        text,
    }: Pick<Dish, 'description' | 'name' | 'searchDescription' | 'text'>,
    { city, locality }: Place,
): string {
    const own = searchDescription.trim();
    if (own !== '') {
        return own;
    }
    const pickup = `Bestel online bij ${SHOP_NAME} in ${locality === '' ? city : locality}, ${city} en haal je eten op.`;
    const summary = wordsOf(text.trim() || description).join(' ');
    const room = LONGEST_DESCRIPTION - lengthOf(`${name}.  ${pickup}`);
    return [
        `${name}.`,
        summary === '' ? '' : sentenceWithin(summary, room),
        pickup,
    ]
        .filter((part) => part !== '')
        .join(' ');
}

export function categoryDescription(
    {
        name,
        searchDescription,
        text,
    }: Pick<Category, 'name' | 'searchDescription' | 'text'>,
    { city }: Place,
): string {
    return (
        searchDescription.trim() ||
        firstWords(
            text.trim() ||
                `Bekijk ons assortiment ${inSentence(name)}. Bestel online en haal je bestelling op bij ${SHOP_NAME} in ${city}.`,
        )
    );
}

export function tagDescription(name: string): string {
    return `Deze gerechten zijn ${inSentence(name)}.`;
}

export function termDescription({
    kind,
    name,
    text,
}: Pick<Term, 'kind' | 'name' | 'text'>): string {
    return firstWords(text.trim() || TERM_TEXTS[kind](inSentence(name)));
}

export function packageDescription(
    {
        description,
        items,
        name,
        searchDescription,
    }: Pick<Package, 'description' | 'items' | 'name' | 'searchDescription'>,
    dishes: readonly Pick<Dish, 'id' | 'name'>[],
): string {
    const own = searchDescription.trim();
    if (own !== '') {
        return own;
    }
    if (description.trim() !== '') {
        return firstWords(description);
    }
    const contents = items.flatMap(({ dishId, pieces }) => {
        const dish = dishes.find(({ id }) => id === dishId);
        return dish === undefined ? [] : [`${pieces}× ${dish.name}`];
    });
    return firstWords(
        contents.length === 0 ? name : `${name}: ${contents.join(', ')}`,
    );
}

export function textDescription({
    searchDescription,
    summary,
    text,
}: {
    readonly searchDescription: string;
    readonly summary: string;
    readonly text: string;
}): string {
    return searchDescription.trim() || summary.trim() || firstWords(text);
}
