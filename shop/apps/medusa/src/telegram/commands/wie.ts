import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import {
    bold,
    code,
    italic,
    type Line,
} from '@minomarkt/emails/chat/markup';
import { ButtonText, Sign } from '@minomarkt/emails/chat/texts';
import { Channel, Role } from '@minomarkt/shared/values/people';

import { actorOf } from '../../modules/staff/access/log.ts';
import {
    readStaff,
    type StaffOverview,
} from '../../modules/staff/overview.ts';
import type { ShopContext } from '../context.ts';
import { toScreen } from '../order-list.ts';
import type { TelegramPart } from '../part.ts';
import type { Screen } from '../screen.ts';

const ROLES = [
    { name: 'Eigenaren', role: Role.Owner, sign: Sign.Settings },
    { name: 'Medewerkers', role: Role.Staff, sign: Sign.Customer },
] as const;

type Member = Pick<
    StaffOverview,
    'id' | 'name' | 'on' | 'role' | 'telegramNumbers'
>;

function memberLine(
    { id, name, telegramNumbers }: Member,
    sign: Sign,
    ownId: string,
): Line {
    return [
        `${sign} `,
        bold(name),
        ...telegramNumbers.flatMap((number) => [' · ', code(number)]),
        ...(id === ownId ? [italic(' (jij)')] : []),
    ];
}

export function whoScreen(
    members: readonly Member[],
    ownId: string,
): Screen {
    const linked = members.filter(
        ({ on, telegramNumbers }) => on && telegramNumbers.length > 0,
    );
    return {
        back: [
            toScreen(ScreenCode.Admin, ButtonText.Back),
            toScreen(
                ScreenCode.Who,
                `${Sign.Refresh} ${ButtonText.Refresh}`,
            ),
        ],
        isPrivate: true,
        isProtected: true,
        sections: [
            ...ROLES.map(({ name, role, sign }) => {
                const own = linked.filter((member) => member.role === role);
                return {
                    heading: `${name} · ${own.length}`,
                    lines:
                        own.length === 0
                            ? [`${Sign.Empty} Niemand heeft deze rol.`]
                            : own.map((member) =>
                                  memberLine(member, sign, ownId),
                              ),
                };
            }),
            {
                lines: [
                    [
                        italic(
                            'Hier zie je wie opdrachten kan uitvoeren met de bot. Pas rollen aan in het dashboard onder ‘Medewerkers’.',
                        ),
                    ],
                ],
            },
        ],
        sign: Sign.People,
        title: `Toegang tot de bot (${linked.length})`,
    };
}

async function open({
    shop: { person, scope },
}: ShopContext): Promise<Screen> {
    const members = await readStaff(scope, {
        channel: Channel.Telegram,
        person: actorOf(person),
    });
    return whoScreen(members, person.id);
}

const part: TelegramPart = {
    command: { name: 'wie', open, screen: ScreenCode.Who },
    screens: [{ code: ScreenCode.Who, open, role: Role.Owner }],
};

export default part;
