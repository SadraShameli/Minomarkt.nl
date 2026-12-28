const BETWEEN_NAMES = ', ';
const BETWEEN_PARTS = /,|\ben\b/;
const LIST_END = /[\s.]+$/;

interface TextOfDish {
    readonly ingredients: readonly string[];
    readonly name: string;
    readonly shortText: string;
}

export interface TextFacts {
    readonly description_is_ingredients: boolean;
    readonly text_is_ingredients: boolean;
}

export function namesOfIngredients(ingredients: readonly string[]): string {
    return ingredients.join(BETWEEN_NAMES);
}

export function dishText({ ingredients, name, shortText }: TextOfDish): string {
    const text = shortText.trim();
    if (text !== '') {
        return text;
    }
    const wholeName = name.toLowerCase();
    const isInName = ingredients.every((ingredient) =>
        wholeName.includes(ingredient.toLowerCase()),
    );
    return isInName ? '' : namesOfIngredients(ingredients);
}

function asList(text: string): string {
    return text
        .toLocaleLowerCase('nl')
        .split(BETWEEN_PARTS)
        .map((part) => part.replace(LIST_END, '').trim())
        .join(',');
}

export function textFactsOf({
    description,
    ...dish
}: TextOfDish & { readonly description: string }): TextFacts {
    const names = namesOfIngredients(dish.ingredients);
    const text = dishText(dish);
    return {
        description_is_ingredients:
            names !== '' && asList(names) === asList(description || text),
        text_is_ingredients: names !== '' && names === text,
    };
}
