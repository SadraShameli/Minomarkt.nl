import type { Translated } from '@minomarkt/shared/translated';

import type { menu as source } from '~/lib/i18n/messages/nl/menu';

export const menu: Translated<typeof source> = {
    advice: {
        fewerOrOther:
            'Спробуйте менше фільтрів або перегляньте іншу категорію.',
        filter: 'Оберіть інший фільтр.',
        word: 'Спробуйте інше слово.',
        wordOrClear: 'Спробуйте інше слово або скиньте фільтри.',
        wordOrFewer: 'Спробуйте інше слово або менше фільтрів.',
    },
    card: {
        about: 'про категорію {category}',
        failed: 'Пошук зараз не працює. Спробуйте ще раз за мить.',
        less: 'Згорнути',
        more: 'Читати далі',
        only: 'Показати лише',
        orderDish: 'Замовити: {dish}',
        sections: 'Розділи меню',
        unavailable: 'Тимчасово немає',
        whole: 'Усе меню',
        withExtra: 'Додатково: {extra}',
        wordExample: 'Спробуйте інше слово, наприклад донер або піца.',
    },
    catalogue: {
        allIngredients:
            '{count, plural, one {Показати {count} інгредієнт} few {Показати всі {count} інгредієнти} many {Показати всі {count} інгредієнтів} other {Показати всі {count} інгредієнта}}',
        allPizzas: 'Усі піци',
        bar: 'Категорія, фільтри й пошук',
        both: 'Обидві',
        categories: 'Категорії',
        category: 'Категорія',
        chosen: 'обрано',
        closeSearch: 'Закрити пошук',
        dishes: 'Страви',
        everything: 'Усе',
        failed: {
            text: 'Спробуйте ще раз за мить або оберіть категорію.',
            title: 'Пошук зараз не працює',
        },
        fewerIngredients: 'Показати менше інгредієнтів',
        filters: 'Фільтри',
        ingredients: 'Інгредієнти',
        pages: 'Сторінки зі стравами',
        pizzas: 'Піци',
        preference: 'Уподобання',
        removeFilter: 'Прибрати фільтр: {filter}',
        search: 'Знайти страву',
        several:
            '{count, plural, one {{count} категорія} few {{count} категорії} many {{count} категорій} other {{count} категорії}}',
        show: 'Показати {results}',
        showResults: 'Показати результати',
        side: 'Пошук і вибір',
        toCart: 'Переглянути кошик',
    },
    headings: {
        allergen: 'Страви із зареєстрованим алергеном: {name}',
        category: 'Замовити: {name}',
        ingredient: 'Страви з інгредієнтом: {name}',
    },
    looking: 'Що б вам хотілося?',
    noDishes: 'Страв не знайдено',
    orderPage: 'Замовити їжу',
    packages: {
        compose: 'Складіть свій набір',
        none: 'Наборів не знайдено',
        pages: 'Сторінки з наборами',
        search: 'Знайти набір',
        snacks: 'Картопля фрі та снеки',
    },
};
