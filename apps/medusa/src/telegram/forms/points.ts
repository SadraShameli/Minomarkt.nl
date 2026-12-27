import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { LONGEST_SHORT_REASON } from '@minomarkt/shared/shapes/basics';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import {
    AskedCorrection,
    PointsCorrection,
    startCorrectingPoints,
} from '~/workflows/customers/correct-points';
import { readBody } from '~/workflows/settings/input';

import { showQuestion } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import type { Screen } from '../screen.ts';
import { answerOf, type Form } from './base.ts';
import { FieldKind } from './values.ts';

const POINTS = {
    check: async (_: ShopContext, points: unknown) =>
        PointsCorrection.shape.points.safeParse(points).success
            ? null
            : 'Stuur een ander aantal: niet nul en hoogstens 100.000.',
    example: 'Stuur bijvoorbeeld 50 om toe te voegen of -20 om af te trekken.',
    key: 'points',
    kind: FieldKind.Whole,
    label: 'Hoeveel punten wil je aanpassen?',
} as const;

const REASON = {
    example: 'Alleen het team ziet je reden, bijvoorbeeld ‘te laat klaar’.',
    key: 'reason',
    kind: FieldKind.Text,
    label: 'Waarvoor pas je de punten aan?',
    longest: LONGEST_SHORT_REASON,
} as const;

export async function askToCorrect(
    { shop: { person, scope } }: ShopContext,
    customerId: string,
    points: number,
    reason: string,
): Promise<Screen> {
    const correction = readBody(AskedCorrection, { points, reason });
    const signed = `${points > 0 ? '+' : ''}${points}`;
    return showQuestion(
        () =>
            startCorrectingPoints(
                scope,
                { channel: Channel.Telegram, person },
                customerId,
                correction,
            ),
        {
            action: StaffAction.PointsCorrect,
            code: ActionCode.PointsCorrect,
            look: {
                no: '‹ Nee, terug',
                title: `Wil je het puntensaldo met ${signed} wijzigen?`,
                yes: `Ja, boek ${points} punten`,
            },
        },
    );
}

export const pointsForm: Form = {
    fields: [POINTS, REASON],
    finish: (context, answers, customerId) =>
        askToCorrect(
            context,
            customerId,
            answerOf(answers, POINTS) ?? 0,
            answerOf(answers, REASON) ?? '',
        ),
    name: 'points',
    title: 'Punten wijzigen',
};
