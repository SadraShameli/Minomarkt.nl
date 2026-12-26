import {
    type AlertText,
    dueText,
    type DueValues,
} from '../lib/alert-texts.ts';
import { shortDayText } from './texts.ts';

export function withPickup(values: DueValues): AlertText {
    const { paragraphs, title } = dueText(values);
    const { day, end, start } = values.pickup;
    return {
        paragraphs: [
            ...paragraphs,
            `Afhalen ${shortDayText(day)} ${start}–${end}`,
        ],
        title,
    };
}
