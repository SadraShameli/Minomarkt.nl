import { answerWithLetters } from '~/app/mail/letters';

export function GET(): Promise<Response> {
    return answerWithLetters('gabarito-latin.woff2');
}
