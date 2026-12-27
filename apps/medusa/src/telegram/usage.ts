import { code } from '@minomarkt/emails/chat/markup';
import { Sign } from '@minomarkt/emails/chat/texts';

import { HOME_BUTTON } from './answer.ts';
import type { Screen } from './screen.ts';

export function usageScreen(text: string, example: string): Screen {
    return {
        back: [HOME_BUTTON],
        isPrivate: true,
        isProtected: false,
        sections: [
            {
                lines: [
                    `${Sign.Help} ${text}`,
                    ['Stuur bijvoorbeeld ', code(example), '.'],
                ],
            },
        ],
        title: '',
    };
}
