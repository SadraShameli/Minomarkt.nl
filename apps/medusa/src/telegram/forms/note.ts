import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Sign } from '@minomarkt/emails/chat/texts';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { Channel } from '@minomarkt/shared/values/people';

import { actorOf } from '~/modules/staff/access/log';
import { resultScreen } from '~/telegram/confirm';
import type { ShopContext } from '~/telegram/context';
import { toScreen } from '~/telegram/order-list';
import type { Screen } from '~/telegram/screen';
import { keyOfUpdate } from '~/telegram/screens/order-actions';
import { writeNote } from '~/workflows/staff-orders/add-note';

import { answerOf, type Form } from './base';
import { FieldKind } from './values';

const TOO_LONG = `Een notitie heeft hoogstens ${LONGEST_NOTE} tekens. Maak je tekst korter.`;

const TEXT = {
    check: async (_context: ShopContext, value: unknown) =>
        typeof value === 'string' && value.length > LONGEST_NOTE
            ? TOO_LONG
            : null,
    example: 'Bijvoorbeeld: klant belt zelf terug.',
    key: 'text',
    kind: FieldKind.Text,
    label: 'Wat wil je het team meegeven?',
    longest: LONGEST_NOTE,
} as const;

function toNotes(number: string) {
    return toScreen(ScreenCode.Notes, `${Sign.Notes} Notities`, number);
}

export async function saveNote(
    context: ShopContext,
    number: string,
    text: string,
): Promise<Screen> {
    if (text.length > LONGEST_NOTE) {
        return resultScreen(`${Sign.Warning} ${TOO_LONG}`, toNotes(number));
    }
    const { person, scope } = context.shop;
    await writeNote(scope, number, {
        actor: actorOf(person),
        channel: Channel.Telegram,
        key: keyOfUpdate(context),
        text,
    });
    return resultScreen(
        `${Sign.Notes} Je notitie staat nu bij bestelling #${number}.`,
        toNotes(number),
    );
}

export const noteForm: Form = {
    fields: [TEXT],
    finish: (context, answers, number) =>
        saveNote(context, number, answerOf(answers, TEXT) ?? ''),
    name: 'note',
    title: 'Interne bestelnotitie',
};
