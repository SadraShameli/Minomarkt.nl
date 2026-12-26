import { writePlain } from '@minomarkt/emails/chat/markup';

import {
    rowsOf,
    type Screen,
    type ScreenButton,
    sectionsOf,
} from './screen.ts';

function describe(button: ScreenButton): string {
    if ('url' in button) {
        return `[${button.text}: ${button.url}]`;
    }
    return 'copy' in button
        ? `[${button.text}: ${button.copy}]`
        : `[${button.text}]`;
}

export function toText(screen: Screen): string {
    const rows = rowsOf(screen).map((row) => row.map(describe).join(' '));
    return [writePlain(sectionsOf(screen)), rows.join('\n')]
        .filter((block) => block !== '')
        .join('\n\n');
}
