import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { ButtonText } from '@minomarkt/emails/chat/texts';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { actorOf } from '../../modules/staff/access/log.ts';
import { requireRole } from '../../modules/staff/access/require-staff.ts';
import { refreshSite } from '../../workflows/system/refresh-site.ts';
import { askFirst, resultScreen } from '../confirm.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';
import { keyOfUpdate } from '../screens/order-actions.ts';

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
