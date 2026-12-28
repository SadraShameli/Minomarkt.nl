import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';

import { readProblem } from '~/lib/problem';
import type { ShopContext } from '~/telegram/context';
import { openForm } from '~/telegram/forms/base';
import { noteForm, saveNote } from '~/telegram/forms/note';
import { readNumbered, wordsOf } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { orderNotFound } from '~/telegram/screens/order';
import { usageScreen } from '~/telegram/usage';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

async function addNote(
    context: ShopContext,
    number: string,
    text: string,
): Promise<Screen | null> {
    try {
        if (text !== '') {
            return await saveNote(context, number, text);
        }
        await findRecord(context.shop.scope, number);
    } catch (error) {
        if (readProblem(error)?.code !== ProblemCode.NotFound) {
            throw error;
        }
        return orderNotFound(number);
    }
    return openForm(context, noteForm, number);
}

function openCommand(
    context: ShopContext,
    mayStore: boolean,
): Promise<Screen | null> {
    const asked = readNumbered(wordsOf(context));
    return asked === null
        ? Promise.resolve(
              usageScreen(
                  'Begin met het bestelnummer en schrijf daarna je notitie.',
                  '/notitie 1652 klant belt zelf terug',
              ),
          )
        : addNote(context, asked.number, mayStore ? asked.rest : '');
}

const part: TelegramPart = {
    actions: [
        {
            code: ActionCode.OrderNote,
            start: (context, { subject }) => addNote(context, subject, ''),
        },
    ],
    command: {
        name: 'notitie',
        open: (context) => openCommand(context, true),
        preview: (context) => openCommand(context, false),
    },
    forms: [noteForm],
};

export default part;
