import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ButtonText } from '@minomarkt/emails/chat/texts';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '~/modules/staff/access/log';
import { requireRole } from '~/modules/staff/access/require-staff';
import { askFirst, resultScreen } from '~/telegram/confirm';
import type { ShopContext } from '~/telegram/context';
import { toScreen } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { keyOfUpdate } from '~/telegram/screens/order-actions';
import { refreshSite } from '~/workflows/system/refresh-site';

function ask(context: ShopContext): Promise<Screen> {
    return askFirst(context, {
        action: StaffAction.SystemRefresh,
        code: ActionCode.SystemRefresh,
        content: {},
        lines: [
            'De site maakt elke pagina opnieuw bij het eerste bezoek. Dat bezoek duurt iets langer.',
            'Niemand wordt uitgelogd en winkelwagens blijven staan.',
        ],
        look: { title: 'Wil je de caches van de website legen?' },
        subject: null,
    });
}

async function refresh(context: ShopContext): Promise<Screen> {
    const { person, scope } = context.shop;
    const { result } = await refreshSite(scope).run({
        input: {
            actor: actorOf(person),
            channel: Channel.Telegram,
            key: keyOfUpdate(context),
        },
    });
    return resultScreen(
        result.unanswered.length === 0
            ? 'De caches van de website zijn geleegd.'
            : 'De website gaf geen antwoord. De caches zijn niet geleegd. Probeer het over een minuut opnieuw.',
        toScreen(ScreenCode.Admin, ButtonText.Back),
    );
}

const part: TelegramPart = {
    actions: [
        {
            action: StaffAction.SystemRefresh,
            afterConfirming: {
                action: StaffAction.SystemRefresh,
                carryOut: refresh,
            },
            code: ActionCode.SystemRefresh,
            start: ask,
        },
    ],
    command: {
        name: 'cache',
        open: async (context) => {
            const { person, scope } = context.shop;
            await requireRole(
                scope,
                person,
                StaffAction.SystemRefresh,
                Channel.Telegram,
            );
            return ask(context);
        },
    },
};

export default part;
