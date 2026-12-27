import type { ShopContext } from '~/telegram/context';
import { showFigures } from '~/telegram/screens/figures';
import { OwnPeriod, PeriodChoice } from '~/workflows/reports/read/period';
import { readBody } from '~/workflows/settings/input';

import { answerOf, type Answers, type Form } from './base';
import { FieldKind } from './values';

const FROM = {
    example: 'Stuur een datum met het jaar, bijvoorbeeld 01-01-2027.',
    key: 'from',
    kind: FieldKind.Day,
    label: 'Vanaf welke afhaaldatum?',
} as const;

const TO = {
    check: async (_: ShopContext, to: unknown, earlier: Answers) =>
        OwnPeriod.safeParse({ from: answerOf(earlier, FROM), to }).success
            ? null
            : 'Stuur de begindatum of een latere dag, hoogstens tien jaar later.',
    example: 'Deze dag telt mee. Stuur bijvoorbeeld 31-01-2027.',
    key: 'to',
    kind: FieldKind.Day,
    label: 'Tot en met welke afhaaldatum?',
} as const;

export const periodForm: Form = {
    fields: [FROM, TO],
    finish: (context, answers) => {
        const { from, to } = readBody(OwnPeriod, {
            from: answerOf(answers, FROM),
            to: answerOf(answers, TO),
        });
        return showFigures(context, {
            choice: PeriodChoice.Own,
            from,
            to,
        });
    },
    name: 'period',
    title: 'Verkoopcijfers · Periode kiezen',
};
