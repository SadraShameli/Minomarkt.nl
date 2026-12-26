import {
    ButtonKind,
    ScreenCode,
    writeButton,
} from '@minomarkt/emails/chat/buttons';
import {
    ButtonText,
    shortMomentText,
    Sign,
} from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import type { ShopContext } from '../context.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen, ScreenButton } from '../screen.ts';

export const NOW_FILTER = 'now';

function to(code: ScreenCode, text: string, subject = ''): ScreenButton {
    return {
        data: writeButton({ code, kind: ButtonKind.Screen, subject }),
        text,
    };
}

export function menuScreen(role: Role, now: Date): Screen {
    return {
        back: [
            to(ScreenCode.Help, `${Sign.Help} Hulp`),
            {
                data: writeButton({ kind: ButtonKind.Close }),
                text: `${Sign.Close} ${ButtonText.Close}`,
            },
        ],
        isPrivate: true,
        isProtected: false,
        rows: [
            [
                {
                    ...to(
                        ScreenCode.Open,
                        `${Sign.Today} Nu afhandelen`,
                        NOW_FILTER,
                    ),
                    style: 'primary',
                },
                to(ScreenCode.Open, `${Sign.Open} Openstaand`),
            ],
            [
                to(ScreenCode.Search, `${Sign.Search} Zoeken`),
                to(ScreenCode.Stock, `${Sign.On} Voorraad`),
            ],
            [
                to(ScreenCode.Today, `${Sign.Today} Vandaag`),
                to(ScreenCode.PickupDay, `${Sign.Time} Afhaaltijden`),
                to(ScreenCode.Figures, `${Sign.Stats} Verkoopcijfers`),
            ],
            [
                to(ScreenCode.Printer, `${Sign.Printer} Bonprinter`),
                to(ScreenCode.Requests, `${Sign.Form} Formulieren`),
                ...(role === Role.Owner
                    ? [to(ScreenCode.Admin, `${Sign.Settings} Beheer`)]
                    : []),
            ],
        ],
        sections: [
            {
                lines: [
                    'Tik op een knop om bestellingen te bekijken, iets op te zoeken of de beschikbaarheid op de website aan te passen.',
                ],
            },
        ],
        sign: Sign.Home,
        title: `Mino-teammenu · ${shortMomentText(now.toISOString())}`,
    };
}

async function open({ shop: { person } }: ShopContext): Promise<Screen> {
    return menuScreen(person.role, new Date());
}

const part: TelegramPart = {
    command: { name: 'menu', open, screen: ScreenCode.Home },
    screens: [{ code: ScreenCode.Home, open, role: Role.Staff }],
};

export default part;
