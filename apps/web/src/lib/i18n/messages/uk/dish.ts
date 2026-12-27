import type { Translated } from '@minomarkt/shared/translated';

import type { dish as source } from '~/lib/i18n/messages/nl/dish';

export const dish: Translated<typeof source> = {
    inPackages: {
        one: 'У цьому наборі',
        several: 'У цих наборах',
    },
    kinds: {
        ayran:
            '{count, plural, one {{count} айран} few {{count} айрани} many {{count} айранів} other {{count} айрану}}',
        baklava:
            '{count, plural, one {{count} порція пахлави} few {{count} порції пахлави} many {{count} порцій пахлави} other {{count} порції пахлави}}',
        burger:
            '{count, plural, one {{count} бургер} few {{count} бургери} many {{count} бургерів} other {{count} бургера}}',
        cola:
            '{count, plural, one {{count} кола} few {{count} коли} many {{count} кол} other {{count} коли}}',
        dish:
            '{count, plural, one {{count} страва} few {{count} страви} many {{count} страв} other {{count} страви}}',
        drink:
            '{count, plural, one {{count} напій} few {{count} напої} many {{count} напоїв} other {{count} напою}}',
        fries:
            '{count, plural, one {{count} порція фрі} few {{count} порції фрі} many {{count} порцій фрі} other {{count} порції фрі}}',
        friesOorlog:
            '{count, plural, one {{count} патат оорлог} few {{count} патат оорлог} many {{count} патат оорлог} other {{count} патат оорлог}}',
        kapsalon:
            '{count, plural, one {{count} капсалон} few {{count} капсалони} many {{count} капсалонів} other {{count} капсалону}}',
        nuggets:
            '{count, plural, =1 {курячі нагетси} one {{count} нагетс} few {{count} нагетси} many {{count} нагетсів} other {{count} нагетса}}',
        pizza:
            '{count, plural, one {{count} піца} few {{count} піци} many {{count} піц} other {{count} піци}}',
        platter:
            '{count, plural, one {{count} тарілка гриль} few {{count} тарілки гриль} many {{count} тарілок гриль} other {{count} тарілки гриль}}',
        salad:
            '{count, plural, one {{count} салат} few {{count} салати} many {{count} салатів} other {{count} салату}}',
        turkishPizza:
            '{count, plural, one {{count} турецька піца} few {{count} турецькі піци} many {{count} турецьких піц} other {{count} турецької піци}}',
        wings:
            '{count, plural, one {{count} крильце} few {{count} крильця} many {{count} крилець} other {{count} крильця}}',
        wrap:
            '{count, plural, one {{count} врап} few {{count} врапи} many {{count} врапів} other {{count} врапа}}',
        wrapOrBun:
            '{count, plural, one {{count} врап або булочка} few {{count} врапи або булочки} many {{count} врапів або булочок} other {{count} врапа або булочки}}',
    },
    morePackages: 'Більше наборів',
    photo: 'Фото {number}',
    photos: 'Фотографії',
    pickup: {
        collect: {
            text:
                'Ваша гаряча їжа чекає на вас: {place}. Паркування безкоштовне.',
            title: 'Заберіть свою їжу',
        },
        compose:
            'Оберіть варіанти для кожної страви. Потім увесь набір буде у вашому кошику.',
        composeTitle: 'Складіть цей набір',
        halal: {
            text: 'Усе наше м’ясо халяльне, і ми щодня готуємо його свіжим.',
            title: '100% халяль',
        },
        moment: 'Оберіть час самовивозу',
        order: {
            text: 'Ви додаєте весь набір до кошика одразу.',
            title: 'Замовте цей набір',
        },
        title: 'Як забрати замовлення',
    },
    productNumber: 'Номер товару: {number}',
    receipt: {
        apart: 'Окремо',
        price: 'Ціна набору',
        saving: 'Вигода набору',
        title: 'Деталі ціни',
    },
    related: 'Вам може сподобатися',
    reviews: {
        about:
            'Відгук може написати кожен. Ми читаємо кожен відгук перед публікацією. Позначка «Підтверджена покупка» означає, що ми бачили в замовленні покупку цієї страви. Для інших відгуків ми цього не перевіряли. Оцінка — це середнє значення всіх схвалених відгуків із зірками.',
        account: 'Біля відгуку буде ім’я з вашого кабінету.',
        agree:
            'Надсилаючи відгук, ви погоджуєтеся з нашою <link>політикою конфіденційності</link>.',
        answer: 'Наша відповідь',
        average: 'У середньому {score} з 5 зірок',
        buyer: 'Підтверджена покупка',
        count:
            '{count, plural, one {{count} відгук} few {{count} відгуки} many {{count} відгуків} other {{count} відгуку}}',
        fields: {
            email: 'Введіть свою електронну пошту.',
            name: 'Введіть своє ім’я.',
            stars: 'Оберіть кількість зірок.',
            text: 'Напишіть свій відгук.',
        },
        google: 'Оцініть нас у Google',
        none: 'Відгуків ще немає. Напишіть перший.',
        send: 'Надіслати відгук',
        stars:
            '{count, plural, one {{count} зірка} few {{count} зірки} many {{count} зірок} other {{count} зірки}}',
        starsOf: '{stars} з 5 зірок',
        thanks:
            'Дякуємо за відгук! Ми перевіряємо кожен відгук перед публікацією.',
        title: 'Відгуки',
        tooLong: 'Не більше ніж {maximum} символів.',
        tooMany:
            'За останню годину ви вже надіслали кілька відгуків. Спробуйте пізніше.',
        unknownName: 'Клієнт',
        what: 'Вам сподобалося?',
        write: 'Написати відгук',
        yours: 'Ваша оцінка',
    },
    usage: 'Як приготувати',
};
