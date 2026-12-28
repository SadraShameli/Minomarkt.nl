const MOST_WORDS = 6;
const SHORTEST_WORD = 2;
const MARKS = /\p{Diacritic}/gu;
const BETWEEN_WORDS = /[\s#]+/u;
const NUMBER = /^\d+$/;

export function plainText(text: string): string {
    return text
        .normalize('NFD')
        .replaceAll(MARKS, '')
        .replaceAll('’', "'")
        .toLowerCase();
}

export function plainWords(search: string): string[] {
    const words = plainText(search)
        .split(BETWEEN_WORDS)
        .filter((word) => NUMBER.test(word) || word.length >= SHORTEST_WORD);
    return [...new Set(words)].slice(0, MOST_WORDS);
}
