const SOFT_HYPHEN = /\u00AD/g;
const WORD_BREAKS = /[\s-]+/;
const NARROW_LETTERS = /[ijl]/gi;
const WIDE_LETTERS = /[mw]/gi;

function widthOf(word: string): number {
    const narrow = word.match(NARROW_LETTERS)?.length ?? 0;
    const wide = word.match(WIDE_LETTERS)?.length ?? 0;
    return [...word].length - 0.5 * narrow + 0.75 * wide;
}

export function longestWord(text: string): number {
    const words = text.replace(SOFT_HYPHEN, '').split(WORD_BREAKS);
    return Math.max(1, ...words.map(widthOf));
}
