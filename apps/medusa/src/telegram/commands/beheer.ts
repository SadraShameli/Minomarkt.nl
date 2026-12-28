import { ActionCode, ScreenCode } from '@minomarkt/emails/chat/buttons';
import { italic } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { HOME_BUTTON } from '~/telegram/answer';
import type { ShopContext } from '~/telegram/context';
import { toAction, toScreen } from '~/telegram/order-list';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';
import { readClosings } from '~/workflows/staff-orders/read/pickup-days';

export function adminScreen(closings: number): Screen {
    return {
        back: [
            HOME_BUTTON,
            toAction(ActionCode.SystemRefresh, `${Sign.Sweep} Cache legen`),
        ],
        isPrivate: true,
        isProtected: false,
        rows: [
            [
                toScreen(
                    ScreenCode.Customer,
                    `${Sign.Customer} Klanten & punten`,
                ),
                toScreen(ScreenCode.Coupons, `${Sign.Coupon} Kortingscodes`),
            ],
            [
                toScreen(
                    ScreenCode.PickupDay,
                    `${Sign.Calendar} Sluitingen & tijden`,
                ),
                toScreen(ScreenCode.Requests, `${Sign.Form} Formulieren`),
            ],
            [
                toScreen(ScreenCode.Printer, `${Sign.Printer} Bonprinter`),
                toScreen(ScreenCode.Status, `${Sign.Settings} Systeemstatus`),
            ],
            [
                toScreen(ScreenCode.Who, `${Sign.People} Toegang & rollen`),
                toScreen(ScreenCode.Log, `${Sign.Log} Beheerlog`),
                toAction(
                    ActionCode.TelegramConnect,
                    `${Sign.Bot} Botverbinding vernieuwen`,
                ),
            ],
        ],
        sections: [
            {
                lines: [
                    `${Sign.Calendar} ${closings} ${
                        closings === 1 ? 'afhaalsluiting' : 'afhaalsluitingen'
                    } gepland`,
                    [
                        italic(
                            'Kies hieronder wat je wilt beheren. Prijzen, vaste openingstijden, afhaalregels en spaarregels pas je aan in het dashboard.',
                        ),
                    ],
                ],
            },
        ],
        sign: Sign.Settings,
        title: 'Beheer voor de eigenaar',
    };
}

async function open({ shop: { scope } }: ShopContext): Promise<Screen> {
    const days = await readClosings(scope);
    return adminScreen(days.filter(({ closed }) => closed).length);
}

const part: TelegramPart = {
    command: { name: 'beheer', open, screen: ScreenCode.Admin },
    screens: [{ code: ScreenCode.Admin, open, role: Role.Owner }],
};

export default part;
