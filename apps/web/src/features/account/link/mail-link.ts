import { CodeInput } from '@minomarkt/shared/shapes/basics';

import { type LinkMoment, LINKS_IN_MAILS } from './link-address';

export interface MailLink {
    readonly code: string;
    readonly moment: LinkMoment;
}

export function readMailLink(parameters: URLSearchParams): MailLink | null {
    for (const { moment, word } of LINKS_IN_MAILS) {
        const link = CodeInput.safeParse({ code: parameters.get(word) });
        if (link.success) {
            return { code: link.data.code, moment };
        }
    }
    return null;
}
