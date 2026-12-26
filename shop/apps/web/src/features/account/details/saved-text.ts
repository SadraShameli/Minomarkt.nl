import type { PassedMessage } from '~/components/messages/passed-message';
import { wholeEmailWord } from '~/components/page/title-measure';

export function savedMessage(newEmail: string | null): PassedMessage {
    return newEmail === null
        ? { kind: 'success', text: 'Je gegevens zijn opgeslagen.' }
        : {
              kind: 'info',
              text: `Je gegevens zijn opgeslagen. Klik op de link in de ${wholeEmailWord('e-mail')} aan ${newEmail} om je nieuwe ${wholeEmailWord('e-mailadres')} te bevestigen. Tot die tijd blijft je oude adres gelden.`,
          };
}

export const GOOGLE_DISCONNECTED = 'Google-account ontkoppeld.';
