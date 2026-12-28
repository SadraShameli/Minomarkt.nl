const LONGEST_WORD = 100;

export function cleanWord(word: string): string {
    return Array.from(word.trim().replaceAll(/\s+/g, ' '))
        .slice(0, LONGEST_WORD)
        .join('');
}
