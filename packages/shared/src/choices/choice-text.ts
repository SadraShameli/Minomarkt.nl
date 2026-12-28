import type { LineChoice } from '../shapes/choices.ts';

const PLAIN_ANSWERS: ReadonlySet<string> = new Set(['geen', 'ja', 'nee']);

export function choiceText({
    groupTitle,
    label,
}: Pick<LineChoice, 'groupTitle' | 'label'>): string {
    const answer = label.trim().toLowerCase();

    return PLAIN_ANSWERS.has(answer) ? `${groupTitle}: ${answer}` : label;
}
