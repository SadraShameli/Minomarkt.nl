export const TileShape = {
    Big: 'big',
    Full: 'full',
    Slim: 'slim',
    Wide: 'wide',
} as const;

export type TileShape = (typeof TileShape)[keyof typeof TileShape];

export const TileTone = {
    Dark: 'dark',
    Light: 'light',
    Sand: 'sand',
    Terra: 'terra',
} as const;

export type TileTone = (typeof TileTone)[keyof typeof TileTone];

export interface TileLook {
    readonly shape: TileShape;
    readonly tone: TileTone;
}

const { Big, Full, Slim, Wide } = TileShape;
const { Dark, Light, Sand, Terra } = TileTone;

const PLANS: readonly (readonly TileShape[])[] = [
    [Full],
    [Big, Big],
    [Big, Wide, Wide],
    [Wide, Wide, Big, Big],
    [Big, Wide, Wide, Big, Big],
    [Big, Wide, Wide, Slim, Slim, Big],
    [Big, Wide, Wide, Slim, Slim, Slim, Slim],
    [Big, Wide, Wide, Slim, Slim, Big, Wide, Wide],
    [Big, Wide, Wide, Slim, Slim, Slim, Slim, Wide, Wide],
    [Big, Wide, Wide, Slim, Slim, Slim, Slim, Slim, Slim, Big],
    [Big, Wide, Wide, Slim, Slim, Slim, Slim, Wide, Wide, Big, Big],
    [Big, Wide, Wide, Slim, Slim, Slim, Slim, Wide, Wide, Slim, Slim, Big],
];

const TONES: readonly TileTone[] = [
    Terra,
    Sand,
    Dark,
    Light,
    Dark,
    Terra,
    Sand,
    Terra,
    Dark,
    Light,
    Sand,
    Dark,
];

export const MOST_TILES = PLANS.length;

export function tilesFor(count: number): TileLook[] {
    return (PLANS[count - 1] ?? []).map((shape, place) => ({
        shape,
        tone: TONES[place] ?? Sand,
    }));
}
