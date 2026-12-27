import { dayOf } from '@minomarkt/shared/dates';

import { askNewTime } from '../ask-new-time.ts';
import { answerOf, type Form } from './base.ts';
import { FieldKind } from './values.ts';

const DAY = {
    check: async (_context: unknown, value: unknown) =>
        typeof value === 'string' && value < dayOf(new Date())
            ? 'Deze dag is al voorbij. Kies vandaag of later.'
            : null,
    example: 'Stuur bijvoorbeeld vandaag, morgen of 3-10.',
    key: 'day',
    kind: FieldKind.Day,
    label: 'Op welke dag komt de klant afhalen?',
} as const;

const TIME = {
    example: 'Stuur een tijd uit het afhaalrooster, bijvoorbeeld 17:30.',
    key: 'time',
    kind: FieldKind.Time,
    label: 'Hoe laat komt de klant afhalen?',
} as const;

export const moveForm: Form = {
    fields: [DAY, TIME],
    finish: async (context, answers, number) => {
        const day = answerOf(answers, DAY);
        const time = answerOf(answers, TIME);
        if (day === null || time === null) {
            throw new Error('The form to move an order was not filled in.');
        }
        return askNewTime(context, number, day, time);
    },
    name: 'move',
    title: 'Afhalen verzetten',
};
