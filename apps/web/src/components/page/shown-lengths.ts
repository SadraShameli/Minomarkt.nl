const WORD = /[^ \n\t]+/g;
const INGREDIENT_ENDS: ReadonlySet<string> = new Set([',', '،']);
const LOOSE_WORDS = [
    'de|een|en|het|in|met|naar|of|op|uit|van|voor',
    'a|an|and|the|on|or|from|with|for|to',
    'aus|auf|das|der|die|ein|eine|für|im|mit|oder|und|vom|von|zu',
    've|veya|ile|bir',
    'أو|على|عن|في|مع|من|إلى',
    'از|با|به|در|و|یا',
    'albo|dla|do|i|lub|na|od|oraz|w|z|ze',
    'або|в|для|до|з|зі|із|і|й|на|та|у',
].join('|');
const LOOSE_END = new RegExp(
    String.raw`(?:[\s,،;:.]|\s(?:${LOOSE_WORDS}))+$`,
    'iu',
);
const LEAST_KEPT = 0.6;

export const DOTS = '…';

type Trying = Generator<string, number, boolean>;

export interface Measured {
    readonly fits: () => boolean;
    readonly text: string;
    readonly write: (shown: string) => void;
}

function* tryLengths(text: string): Trying {
    if (yield text) {
        return text.length;
    }
    const ends = [...text.matchAll(WORD)].map(
        ({ 0: word, index }) => index + word.length,
    );
    const kept = (count: number) =>
        text.slice(0, ends[count - 1]).replace(LOOSE_END, '');
    let most = 1;
    let tooMany = ends.length;
    while (tooMany - most > 1) {
        const middle = Math.floor((most + tooMany) / 2);
        if (yield `${kept(middle)}${DOTS}`) {
            most = middle;
        } else {
            tooMany = middle;
        }
    }
    const ingredients =
        ends
            .slice(0, most)
            .findLastIndex((end) => INGREDIENT_ENDS.has(text.charAt(end - 1))) +
        1;
    return kept(ingredients >= most * LEAST_KEPT ? ingredients : most).length;
}

export function shownLengths(measured: readonly Measured[]): number[] {
    const lengths = measured.map(({ text }) => text.length);
    let open = measured.map((one, place) => {
        const trying = tryLengths(one.text);
        return { one, place, step: trying.next(), trying };
    });
    while (open.length > 0) {
        for (const { one, step } of open) {
            if (!step.done) {
                one.write(step.value);
            }
        }
        const answers = open.map(({ one }) => one.fits());
        open = open.flatMap((current, index) => {
            const { place, trying } = current;
            const step = trying.next(answers[index] === true);
            if (step.done) {
                lengths[place] = step.value;
                return [];
            }
            return [{ ...current, step }];
        });
    }
    return lengths;
}
