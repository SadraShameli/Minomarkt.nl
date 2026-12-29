import type { Translated } from '@minomarkt/shared/translated';

import type { consent as source } from '~/lib/i18n/messages/nl/consent';

export const consent: Translated<typeof source> = {
    accept: 'Прийняти',
    alwaysOn: 'Завжди увімкнено',
    choosePerKind: 'Вибрати за видами',
    chosen: 'Статистику {statistics, select, true {увімкнено} other {вимкнено}}, маркетинг {marketing, select, true {увімкнено} other {вимкнено}}. Це завжди можна змінити тут.',
    chosenTitle: 'Ваш вибір',
    close: 'Закрити',
    explanation: {
        afterYes: 'Інша статистика й маркетинг вмикаються лише з вашої згоди.',
        anyTime:
            'Cloudflare вимірює одразу, але без cookie. Вибір завжди можна змінити.',
        untilRefused:
            'Ми використовуємо Google Analytics і відстежуємо джерела замовлень, доки ви не відмовитеся.',
    },
    kinds: {
        functional: {
            text: 'Потрібні для роботи сайту, наприклад кошика.',
            title: 'Необхідні',
        },
        marketing: {
            text: 'Створює профіль для реклами, також на інших сайтах, показує Google Карти й дозволяє Google попросити відгук після замовлення. Вмикається лише з вашої згоди.',
            title: 'Маркетинг',
        },
        statistics: {
            text: 'Ми використовуємо Google Analytics і відстежуємо джерела замовлень, доки ви не відмовитеся. Clarity, вимірювання Algolia та записи Sentry вмикаються лише з вашої згоди.',
            title: 'Статистика',
        },
    },
    next: 'Далі',
    off: 'Вимк.',
    on: 'Увімк.',
    open: 'Керувати згодою',
    policy: 'Про файли cookie',
    previous: 'Назад',
    progress: '{card} з {cards}',
    refuse: 'Відмовитися',
    save: 'Зберегти вибір',
    saved: 'Вибір збережено. Статистику {statistics, select, true {увімкнено} other {вимкнено}}, маркетинг {marketing, select, true {увімкнено} other {вимкнено}}. Його завжди можна змінити на сторінці «Про файли cookie».',
    switchSaved: 'Збережено',
    title: 'Ми використовуємо cookie',
    withoutScripts: 'Без JavaScript тут не можна зробити вибір.',
};
