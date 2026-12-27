import { ScreenCode } from '@minomarkt/emails/chat/buttons';

import { orMissing } from '~/telegram/answer';
import { askNewTime } from '~/telegram/ask-new-time';
import type { ShopContext } from '~/telegram/context';
import { readDay, readTime } from '~/telegram/forms/values';
import { readNumbered, toScreen, wordsOf } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { showFreeTimes } from '~/telegram/screens/free-times';
import { orderNotFound } from '~/telegram/screens/order';
import { usageScreen } from '~/telegram/usage';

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
        open: (context) =>
            orMissing(
                () => move(context),
                () =>
                    orderNotFound(readNumbered(wordsOf(context))?.number ?? ''),
            ),
    },
};

export default part;
