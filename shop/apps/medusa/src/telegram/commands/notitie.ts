import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';

import { readProblem } from '../../lib/problem.ts';
import { findRecord } from '../../workflows/staff-orders/read/find-record.ts';
import type { ShopContext } from '../context.ts';
import { openForm } from '../forms/base.ts';
import { noteForm, saveNote } from '../forms/note.ts';
import { readNumbered, wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { orderNotFound } from '../screens/order.ts';
import { usageScreen } from '../usage.ts';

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
