export interface TextOfDish {
    readonly ingredients: readonly string[];
    readonly name: string;
    readonly shortText: string;
}

export function dishText({
    ingredients,
    name,
    shortText,
}: TextOfDish): string {
    const text = shortText.trim();
    if (text !== '') {
        return text;
    }
    const wholeName = name.toLowerCase();
    const isInName = ingredients.every((ingredient) =>
        wholeName.includes(ingredient.toLowerCase()),
    );
    return isInName ? '' : ingredients.join(', ');
}
