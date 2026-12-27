import type { Translated } from '@minomarkt/shared/translated';

import type { search as source } from '~/lib/i18n/messages/nl/search';

export const search: Translated<typeof source> = {
    action: 'Знайти',
    all: 'Усе',
    allResults: 'Усі результати',
    categories: 'Категорії',
    chooseDish: 'Виберіть страву або категорію',
    clear: 'Очистити',
    count:
        '{count, plural, one {{count} результат} few {{count} результати} many {{count} результатів} other {{count} результату}}',
    countFor:
        '{count, plural, one {{count} результат} few {{count} результати} many {{count} результатів} other {{count} результату}}: «{word}»',
    failed:
        'Пошук зараз не працює. Спробуйте трохи згодом або виберіть страву з меню.',
    favourites: 'Улюблене',
    findDish: 'Знайти страву',
    groups: {
        articles: 'Довідник',
        bundles: 'Набори',
        pages: 'Сторінки',
        products: 'Страви',
    },
    kind: 'Тип',
    noAnswerFor: 'Немає відповіді: «{word}»',
    noDishes:
        'Страв не знайдено. Спробуйте інше слово, наприклад донер або піца.',
    noneFor: 'Нічого не знайдено: «{word}»',
    noResults:
        'Нічого не знайдено. Спробуйте інше слово, наприклад донер або піца.',
    notAnswered: {
        text: 'Спробуйте трохи згодом або виберіть страву чи категорію нижче.',
        title: 'Пошук зараз не працює',
    },
    onSite: 'Пошук на сайті',
    otherWord: 'Спробуйте інше слово',
    pager: 'Сторінки: {title}',
    start: 'Що ви шукаєте?',
    suggestions: 'Підказки пошуку',
    tryWord: 'Спробуйте слово для пошуку',
    words: {
        baklava: 'пахлава',
        burger: 'бургер',
        catering: 'кейтеринг',
        kapsalon: 'капсалон',
        pizza: 'піца',
        salad: 'салат',
        sandwich: 'сендвіч',
        turkishPizza: 'турецька піца',
    },
};
