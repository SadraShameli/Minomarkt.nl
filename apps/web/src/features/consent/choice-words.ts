import type { Choice } from './choice';

export function choiceWords({ marketing, statistics }: Choice) {
    return { marketing: String(marketing), statistics: String(statistics) };
}
