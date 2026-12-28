import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { code } from '@minomarkt/emails/chat/markup';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { HOME_BUTTON } from '~/telegram/answer';
import { resultScreen } from '~/telegram/confirm';
import type { ShopContext } from '~/telegram/context';
import { openForm } from '~/telegram/forms/base';
import { askToCorrect, pointsForm } from '~/telegram/forms/points';
import { readWhole } from '~/telegram/forms/values';
import { wordsOf } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import {
    customerButton,
    customerNotFound,
    showNewSearch,
} from '~/telegram/screens/customer';
import { startCorrectingPoints } from '~/workflows/customers/correct-points';
import { findAccountId } from '~/workflows/customers/read/find-people';

const USAGE: Screen = {
    back: [HOME_BUTTON],
    isPrivate: true,
    isProtected: false,
    sections: [
        {
            lines: [
                [
                    'Gebruik deze opdracht: ',
                    code('/punten klant [punten] [reden]'),
                ],
                'Voor ‘klant’ stuur je het klantnummer uit /klant of het e-mailadres.',
            ],
        },
    ],
    title: '',
};

async function open(context: ShopContext): Promise<Screen | null> {
    const [asked = '', amount = '', ...others] = wordsOf(context).split(/\s+/);
    if (asked === '') {
        return USAGE;
    }
    const customerId = await findAccountId(context.shop.scope, asked);
    if (customerId === null) {
        return asked.includes('@')
            ? customerNotFound()
            : showNewSearch(context, asked);
    }
    const points = readWhole(amount);
    const reason = others.join(' ');
    return points === null || reason === ''
        ? openForm(context, pointsForm, customerId)
        : askToCorrect(context, customerId, points, reason);
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.PointsCorrect,
            afterConfirming: {
                confirm: async (
                    { shop: { person, scope } },
                    confirmation,
                    subject,
                ) => {
                    const { balance } = await startCorrectingPoints(
                        scope,
                        { channel: Channel.Telegram, person },
                        subject ?? '',
                        { confirmation },
                    );
                    return resultScreen(
                        `Het saldo is aangepast. Het nieuwe saldo is ${balance} punten.`,
                        customerButton(subject ?? ''),
                    );
                },
            },
            code: ActionCode.PointsCorrect,
            start: (context, { subject }) =>
                openForm(context, pointsForm, subject),
        },
    ],
    command: { name: 'punten', open },
    forms: [pointsForm],
};

export default part;
