import { NewsletterChange } from '@minomarkt/shared/shapes/account';

import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';

interface Message extends PassedMessage {
    readonly stays?: boolean;
}

const SAVED: Message = {
    kind: 'success',
    text: 'Voorkeuren opgeslagen.',
};

const RESULTS: Readonly<Record<NewsletterChange, Message>> = {
    [NewsletterChange.Busy]: {
        kind: 'info',
        stays: true,
        text: 'Je voorkeuren zijn opgeslagen, behalve de nieuwsbrief. We kunnen vandaag geen bevestigingsmails versturen. Zet de nieuwsbrief morgen opnieuw aan.',
    },
    [NewsletterChange.Failed]: {
        kind: 'error',
        text: 'Je voorkeuren zijn opgeslagen, maar aanmelden voor de nieuwsbrief is niet gelukt. Probeer het later opnieuw.',
    },
    [NewsletterChange.Invited]: {
        kind: 'info',
        stays: true,
        text: `Voorkeuren opgeslagen. Klik op de link in de ${wholeEmailWord('e-mail')} die we je sturen om je aan te melden voor de nieuwsbrief.`,
    },
    [NewsletterChange.On]: SAVED,
};

export function resultMessage(change: NewsletterChange | null): Message {
    return change === null ? SAVED : RESULTS[change];
}
