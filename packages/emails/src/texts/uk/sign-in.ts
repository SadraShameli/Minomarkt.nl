import type { signIn as source } from '@minomarkt/emails/texts/nl/sign-in';
import type { Translated } from '@minomarkt/shared/translated';

export const signIn: Translated<typeof source> = {
    button: 'Увійти',
    expiry: 'Це посилання діє {period} і спрацює лише один раз.',
    newButton: 'Створити кабінет',
    newSmallPrint:
        '{expiry} Створюючи кабінет, ви погоджуєтеся з нашою <link>політикою конфіденційності</link>. {notAsked}',
    newText:
        'Вітаємо! Натисніть кнопку нижче, щоб створити кабінет. Ви одразу увійдете.',
    newTitle: 'Створіть свій кабінет',
    text: 'Натисніть кнопку нижче, щоб увійти до свого кабінету в {shop}.',
    textAfterOrder:
        'Вітаємо! Ми створили для вас кабінет. Натисніть кнопку нижче, щоб увійти.',
    title: 'Ваше посилання для входу',
};
