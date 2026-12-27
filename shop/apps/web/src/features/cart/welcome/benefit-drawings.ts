import { DrawingName } from '~/components/drawings/names';

const DRAWINGS_BY_WORD = [
    ['servicekosten', DrawingName.Coins],
    ['afhaaltijd', DrawingName.Calendar],
    ['warm', DrawingName.Cloche],
    ['punten', DrawingName.Coin],
] as const;

export function drawingOfBenefit(benefit: string): DrawingName | null {
    const text = benefit.toLowerCase();
    return (
        DRAWINGS_BY_WORD.find(([word]) => text.includes(word))?.[1] ?? null
    );
}
