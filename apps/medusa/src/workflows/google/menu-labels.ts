import { type FaultyDish, MenuFault, throwMenuFault } from './menu-fault.ts';

const LANGUAGE = 'nl';
const LONGEST_NAME = 140;
const LONGEST_TEXT = 1000;
const SPACE = /\s+/gu;

export const SPICY = 'MEDIUM';

export const GoogleDiet = {
    GlutenFree: 'GLUTEN_FREE',
    Halal: 'HALAL',
    Vegan: 'VEGAN',
    Vegetarian: 'VEGETARIAN',
} as const;

export type GoogleDiet = (typeof GoogleDiet)[keyof typeof GoogleDiet];

export interface MenuLabel {
    readonly description: string;
    readonly displayName: string;
    readonly languageCode: typeof LANGUAGE;
}

export function cutText(text: string, longest: number): string {
    return Array.from(text.replace(SPACE, ' ').trim())
        .slice(0, longest)
        .join('')
        .trimEnd();
}

export function labelOf(name: string, text = ''): MenuLabel {
    return {
        description: cutText(text, LONGEST_TEXT),
        displayName: cutText(name, LONGEST_NAME),
        languageCode: LANGUAGE,
    };
}

export function dishLabelOf(
    dish: FaultyDish,
    choice: string | null,
    text = '',
): MenuLabel {
    if (choice === null) {
        return labelOf(dish.name, text);
    }
    const ending = ` (${cutText(choice, Number.POSITIVE_INFINITY)})`;
    const room = LONGEST_NAME - Array.from(ending).length;
    return room < 1
        ? throwMenuFault(MenuFault.ChoicesTooLong, dish)
        : labelOf(`${cutText(dish.name, room)}${ending}`, text);
}
