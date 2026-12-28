import { measureSearch } from './events';

const SHORTEST_WORD = 2;
const PAUSE_MS = 1200;
const EMAIL_SIGN = '@';
const PHONE_NUMBER = /\d(?:[\s()./-]*\d){7}/;

let timer: ReturnType<typeof setTimeout> | undefined;
let lastWord = '';

function isPersonal(word: string): boolean {
    return word.includes(EMAIL_SIGN) || PHONE_NUMBER.test(word);
}

function sendWord(word: string): void {
    if (word !== lastWord && !isPersonal(word)) {
        lastWord = word;
        measureSearch(word);
    }
}

export function measureTypedWord(typed: string): void {
    clearTimeout(timer);
    const word = typed.trim().toLowerCase();
    if (word.length < SHORTEST_WORD) {
        lastWord = '';
        return;
    }
    timer = setTimeout(() => sendWord(word), PAUSE_MS);
}
