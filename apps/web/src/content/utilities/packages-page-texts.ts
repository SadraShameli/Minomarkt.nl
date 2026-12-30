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

export interface ShopWords {
    readonly name: string;
    readonly town: string;
}

export function shopText(
    filled: string | null | undefined,
    usual: string,
    { name, town }: ShopWords,
): string {
    return ((filled?.trim() ?? '') || usual)
        .replaceAll(NAME_MARK, () => name)
        .replaceAll(TOWN_MARK, () => town);
}

export function packagesTexts(
    filled: Readonly<Partial<Record<PackagesText, string | null>>>,
    usual: PackagesTexts,
    words: ShopWords,
): PackagesTexts {
    const read = (field: PackagesText): string =>
        shopText(filled[field], usual[field], words);
    return {
        [PackagesText.Title]: read(PackagesText.Title),
        [PackagesText.Text]: read(PackagesText.Text),
        [PackagesText.Question]: read(PackagesText.Question),
        [PackagesText.GoogleText]: read(PackagesText.GoogleText),
    };
}
