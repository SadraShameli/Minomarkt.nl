import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { code } from '@minomarkt/emails/chat/markup';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { startCorrectingPoints } from '../../workflows/customers/correct-points.ts';
import { findPeople } from '../../workflows/customers/read/find-people.ts';
import { HOME_BUTTON } from '../answer.ts';
import { resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { openForm } from '../forms/base.ts';
import { askToCorrect, pointsForm } from '../forms/points.ts';
import { readWhole } from '../forms/values.ts';
import { wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import {
    customerButton,
    customerNotFound,
    showNewSearch,
} from '../screens/customer.ts';

const CUSTOMER_ID = /^cus_\w{1,60}$/;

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

async function findCustomer(
    { shop: { scope } }: ShopContext,
    asked: string,
): Promise<string | null> {
    if (CUSTOMER_ID.test(asked)) {
        return asked;
    }
    const wanted = asked.toLowerCase();
    const person = (await findPeople(scope, asked)).find(
        ({ contact, kind }) =>
            kind === ActorKind.Customer &&
            contact.email?.toLowerCase() === wanted,
    );
    return person?.customerId ?? null;
}

async function open(context: ShopContext): Promise<Screen | null> {
    const [asked = '', amount = '', ...others] =
        wordsOf(context).split(/\s+/);
    if (asked === '') {
        return USAGE;
    }
    const customerId = await findCustomer(context, asked);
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
                    const customerId = subject ?? '';
                    const { balance } = await startCorrectingPoints(
                        scope,
                        { channel: Channel.Telegram, person },
                        customerId,
                        { confirmation },
                    );
                    return resultScreen(
                        `Het saldo is aangepast. Het nieuwe saldo is ${balance} punten.`,
                        customerButton(customerId),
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
