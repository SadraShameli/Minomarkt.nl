import { answerWithLetters } from '~/app/mail/letters';

export function GET(): Promise<Response> {
    return answerWithLetters('gabarito-latin-ext.woff2');
}
