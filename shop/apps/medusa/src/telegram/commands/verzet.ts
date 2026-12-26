import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ProblemCode } from '@minomarkt/shared/problems';

import { readProblem } from '../../lib/problem.ts';
import { askNewTime } from '../ask-new-time.ts';
import type { ShopContext } from '../context.ts';
import { readDay, readTime } from '../forms/values.ts';
import { readNumbered, toScreen, wordsOf } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { showFreeTimes } from '../screens/free-times.ts';
import { orderNotFound } from '../screens/order.ts';
import { usageScreen } from '../usage.ts';

const EXAMPLE = '/verzet 1652 morgen 17:30';

async function move(context: ShopContext): Promise<Screen> {
    const asked = readNumbered(wordsOf(context));
    if (asked === null) {
        return {
            ...usageScreen(
                'Begin met het bestelnummer. Dag en tijd mag je erachter zetten.',
                EXAMPLE,
            ),
            back: [toScreen(ScreenCode.Open, 'Openstaande bestellingen')],
        };
    }
    const { number, rest } = asked;
    if (rest === '') {
        return showFreeTimes(context, { page: 1, subject: number });
    }
    const [dayWord = '', ...timeWords] = rest.split(/\s+/);
    const day = readDay(dayWord, new Date());
    if (day === null) {
        return usageScreen(`Ik begrijp de dag ‘${dayWord}’ niet.`, EXAMPLE);
    }
    if (timeWords.length === 0) {
        return showFreeTimes(context, {
            page: 1,
            subject: `${number}.${day}`,
        });
    }
    const time = readTime(timeWords.join(''));
    return time === null
        ? usageScreen(
              `Ik begrijp de tijd ‘${timeWords.join(' ')}’ niet.`,
              EXAMPLE,
          )
        : askNewTime(context, number, day, time);
}

const part: TelegramPart = {
    command: {
        name: 'verzet',
        open: async (context) => {
            try {
                return await move(context);
            } catch (error) {
                if (readProblem(error)?.code !== ProblemCode.NotFound) {
                    throw error;
                }
                return orderNotFound(
                    readNumbered(wordsOf(context))?.number ?? '',
                );
            }
        },
    },
};

export default part;
