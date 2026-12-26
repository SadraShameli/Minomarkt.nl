import type { LineChoice } from '@minomarkt/shared/shapes/choices';

const PLAIN_ANSWERS: readonly string[] = ['geen', 'ja', 'nee'];

export function choiceText({
    groupTitle,
    label,
}: Pick<LineChoice, 'groupTitle' | 'label'>): string {
    const answer = label.trim().toLowerCase();

    return PLAIN_ANSWERS.includes(answer) ? `${groupTitle}: ${answer}` : label;
}
