import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { code, type Section } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';

import { hasRole } from '~/modules/staff/access/require-staff';
import { HOME_BUTTON } from '~/telegram/answer';
import { CommandGroup, COMMANDS } from '~/telegram/command-list';
import type { ShopContext } from '~/telegram/context';
import type { TelegramPart } from '~/telegram/part';
import type { Screen } from '~/telegram/screen';

function sectionOf(group: CommandGroup, role: Role): Section[] {
    const lines = COMMANDS.filter(
        (command) => command.group === group && hasRole({ role }, command.role),
    ).map(({ description, usage }) => [code(usage), ` · ${description}`]);
    return lines.length === 0 ? [] : [{ heading: group, lines }];
}

export function helpScreen(role: Role): Screen {
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    'Stuur een opdracht uit de lijst, of tik op Hoofdmenu om de knoppen te gebruiken. Vervang ‘nummer’ door het bestelnummer. Tussen [ ] staan extra opties die je kunt weglaten.',
                ],
            },
            ...Object.values(CommandGroup).flatMap((group) =>
                sectionOf(group, role),
            ),
        ],
        sign: Sign.Help,
        title: 'Hulp bij de Mino-bot',
    };
}

async function open({ shop: { person } }: ShopContext): Promise<Screen> {
    return helpScreen(person.role);
}

const part: TelegramPart = {
    command: { name: 'hulp', open, screen: ScreenCode.Help },
    screens: [{ code: ScreenCode.Help, open, role: Role.Staff }],
};

export default part;
