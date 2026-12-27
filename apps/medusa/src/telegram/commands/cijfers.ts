import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { code } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { withNotice } from '~/telegram/answer';
import { openForm } from '~/telegram/forms/base';
import { periodForm } from '~/telegram/forms/period';
import { readDay } from '~/telegram/forms/values';
import { toScreen, wordsOf } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import {
    FILL_IN_DAYS,
    ONLY_TODAY,
    showFigures,
} from '~/telegram/screens/figures';
import {
    OwnPeriod,
    PeriodChoice,
    type PeriodQuestion,
} from '~/workflows/reports/read/period';

const BETWEEN_DAYS = /\s+(?:(?:t\/m|tot)\s+)?/i;

function questionOf(words: string, now: Date): PeriodQuestion | null {
    if (words === '') {
        return { choice: PeriodChoice.Today };
    }
    const [from = '', to = '', ...others] = words.split(BETWEEN_DAYS);
    const period = OwnPeriod.safeParse({
        from: readDay(from, now),
        to: readDay(to, now),
    });
    return period.success && others.length === 0
        ? { ...period.data, choice: PeriodChoice.Own }
        : null;
}

function explainDays(now: Date): Screen {
    const today = dayOf(now);
    return {
        back: [toScreen(ScreenCode.Figures, '‹ Verkoopcijfers')],
        isPrivate: true,
        isProtected: false,
        rows: [[FILL_IN_DAYS]],
        sections: [
            {
                lines: [
                    'Stuur een begin- en einddatum. De einddatum telt mee.',
                    [code(`/cijfers ${addDays(today, -6)} ${today}`)],
                ],
            },
        ],
        sign: Sign.Stats,
        title: 'Verkoopcijfers · Periode kiezen',
    };
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.FiguresPeriod,
            code: ActionCode.FiguresPeriod,
            start: (context) => openForm(context, periodForm),
        },
    ],
    command: {
        name: 'cijfers',
        open: async (context) => {
            const now = new Date();
            const words = wordsOf(context);
            if (context.shop.person.role !== Role.Owner) {
                return withNotice(
                    await showFigures(context, {
                        choice: PeriodChoice.Today,
                    }),
                    words === '' ? null : ONLY_TODAY,
                );
            }
            const question = questionOf(words, now);
            return question === null
                ? explainDays(now)
                : showFigures(context, question);
        },
        screen: ScreenCode.Figures,
    },
    forms: [periodForm],
};

export default part;
