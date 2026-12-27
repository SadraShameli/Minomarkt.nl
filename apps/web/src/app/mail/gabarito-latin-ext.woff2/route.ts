import { answerWithLetters } from '~/app/mail/letters';

export const dynamic = 'force-static';

export function GET(): Promise<Response> {
    return answerWithLetters('gabarito-latin-ext.woff2');
}
