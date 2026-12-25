const FIXED_SPACE = '\u00A0';
const NUMBER_BEFORE_WORD = /(?<![\d.,:])(\d{1,4}) (?=\p{L})/gu;
const TIMES = /(\d:\d\d) (tot|en) (?=\d{1,2}:\d\d)/g;

export function unbroken(text: string): string {
    return text
        .replace(NUMBER_BEFORE_WORD, `$1${FIXED_SPACE}`)
        .replace(TIMES, `$1${FIXED_SPACE}$2${FIXED_SPACE}`);
}
