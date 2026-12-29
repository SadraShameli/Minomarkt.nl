import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import type { Term } from '@minomarkt/shared/shapes/choices';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import type { Locale } from '@minomarkt/shared/values/locale';

import { inSentence as inOrdinarySentence } from '~/lib/in-sentence';
import { withoutLinks } from '~/lib/link-in-text';
import { nameList } from '~/lib/name-list';

import { atPlace, type InLanguage, inTown, type Place } from './in-language';
import { lengthOf } from './titles';

export const LONGEST_DESCRIPTION = 160;
const SHORTEST_WHOLE = 70;

const CUT = '…';
const ENDS_SENTENCE = /[.!?…؟]$/u;
const WHOLE_SENTENCES = /^.*[.!?؟](?= )/u;
const SPACE = /\s+/u;
const LOOSE_END = /[ ,;:،؛]+$/u;
const PROPER_NAMES: ReadonlySet<string> = new Set([
    'Adana',
    'Griekse',
    'Turkse',
]);

function wordsOf(text: string): string[] {
    return text.split(SPACE).filter((word) => word !== '');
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

function firstWords(text: string): string {
    const whole = wordsOf(text).join(' ');
    if (lengthOf(whole) <= LONGEST_DESCRIPTION) {
        return whole;
    }
    const start = Array.from(whole)
        .slice(0, LONGEST_DESCRIPTION + 1)
        .join('');
    const sentences = WHOLE_SENTENCES.exec(start)?.[0] ?? '';
    return lengthOf(sentences) < SHORTEST_WHOLE
        ? sentenceWithin(whole, LONGEST_DESCRIPTION)
        : sentences;
}

export function inSentence(name: string, locale: Locale): string {
    return PROPER_NAMES.has(name.split(' ', 1)[0] ?? '')
        ? name
        : inOrdinarySentence(name, locale);
}

export function pickupSentence(place: Place, language: InLanguage): string {
    return language.t('descriptions.dish', {
        shop: SHOP_NAME,
        town: atPlace(place, language),
    });
}

export function dishDescription(
    {
        description,
        name,
        searchDescription,
        text,
    }: Pick<Dish, 'description' | 'name' | 'searchDescription' | 'text'>,
    place: Place,
    language: InLanguage,
): string {
    const own = searchDescription.trim();
    if (own !== '') {
        return own;
    }
    const pickup = pickupSentence(place, language);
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
    place: Pick<Place, 'city'>,
    language: InLanguage,
): string {
    return (
        searchDescription.trim() ||
        firstWords(
            withoutLinks(text).trim() ||
                language.t('descriptions.category', {
                    name: inSentence(name, language.locale),
                    shop: SHOP_NAME,
                    town: inTown(place, language),
                }),
        )
    );
}

export function tagDescription(
    name: string,
    { locale, t }: InLanguage,
): string {
    return t('descriptions.tag', { name: inSentence(name, locale) });
}

export function termDescription(
    { kind, name, text }: Pick<Term, 'kind' | 'name' | 'text'>,
    { locale, t }: InLanguage,
): string {
    return firstWords(
        text.trim() ||
            t(`descriptions.term.${kind}`, { name: inSentence(name, locale) }),
    );
}

export function packageDescription(
    {
        description,
        items,
        name,
        searchDescription,
    }: Pick<Package, 'description' | 'items' | 'name' | 'searchDescription'>,
    dishes: readonly Pick<Dish, 'id' | 'name'>[],
    locale: Locale,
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
        contents.length === 0 ? name : `${name}: ${nameList(contents, locale)}`,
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
