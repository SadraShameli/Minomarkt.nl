export const PackagesText = {
    Title: 'title',
    Text: 'text',
    Question: 'question',
    GoogleText: 'googleText',
} as const;

export type PackagesText = (typeof PackagesText)[keyof typeof PackagesText];

type PackagesTexts = Readonly<Record<PackagesText, string>>;

const NAME_MARK = '[winkel]';
const TOWN_MARK = '[plaats]';

interface ShopWords {
    readonly name: string;
    readonly town: string;
}

export function packagesTexts(
    filled: Readonly<Partial<Record<PackagesText, string | null>>>,
    usual: PackagesTexts,
    { name, town }: ShopWords,
): PackagesTexts {
    const read = (field: PackagesText): string =>
        ((filled[field]?.trim() ?? '') || usual[field])
            .replaceAll(NAME_MARK, () => name)
            .replaceAll(TOWN_MARK, () => town);
    return {
        [PackagesText.Title]: read(PackagesText.Title),
        [PackagesText.Text]: read(PackagesText.Text),
        [PackagesText.Question]: read(PackagesText.Question),
        [PackagesText.GoogleText]: read(PackagesText.GoogleText),
    };
}
