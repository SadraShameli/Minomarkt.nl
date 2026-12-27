export const PackagesText = {
    Title: 'title',
    Text: 'text',
    Question: 'question',
    GoogleText: 'googleText',
} as const;

export type PackagesText = (typeof PackagesText)[keyof typeof PackagesText];

const NAME_MARK = '[winkel]';
const TOWN_MARK = '[plaats]';

export const USUAL_PACKAGES_TEXTS: Readonly<Record<PackagesText, string>> = {
    [PackagesText.Title]: 'Pakketten en maaltijddeals',
    [PackagesText.Text]: `Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in ${TOWN_MARK}.`,
    [PackagesText.Question]: 'Waar heb je trek in?',
    [PackagesText.GoogleText]: `Maaltijddeals en pakketten bij ${NAME_MARK}: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in ${TOWN_MARK}.`,
};

interface ShopWords {
    readonly name: string;
    readonly town: string;
}

export function packagesTexts(
    filled: Readonly<Partial<Record<PackagesText, string | null>>>,
    { name, town }: ShopWords,
): Record<PackagesText, string> {
    const read = (field: PackagesText): string =>
        ((filled[field]?.trim() ?? '') || USUAL_PACKAGES_TEXTS[field])
            .replaceAll(NAME_MARK, () => name)
            .replaceAll(TOWN_MARK, () => town);
    return {
        [PackagesText.Title]: read(PackagesText.Title),
        [PackagesText.Text]: read(PackagesText.Text),
        [PackagesText.Question]: read(PackagesText.Question),
        [PackagesText.GoogleText]: read(PackagesText.GoogleText),
    };
}
