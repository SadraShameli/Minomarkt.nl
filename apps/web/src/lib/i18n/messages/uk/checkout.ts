import type { Translated } from '@minomarkt/shared/translated';

import type { checkout as source } from '~/lib/i18n/messages/nl/checkout';

export const checkout: Translated<typeof source> = {
    changes: {
        description: 'Ще нічого не замовлено. Усе правильно?',
        gone: 'Прибрано',
        leave: 'Назад до замовлення',
        now: 'Зараз:',
        was: 'Було:',
    },
    collect:
        'Я розумію, що маю забрати замовлення самостійно. Ми не доставляємо. Роблячи замовлення, ви погоджуєтеся з нашою <link>політикою конфіденційності</link>.',
    details: {
        addresses: 'Оберіть збережену адресу',
        confirmation: 'Підтвердження надійде на <email>{email}</email>.',
        firstName: 'Ім’я',
        lastName: 'Прізвище',
        news: 'Повідомлення про замовлення надійдуть на <email>{email}</email>.',
        otherAddress: 'Інша адреса',
        title: 'Ваші дані',
    },
    empty: 'Спершу додайте щось у кошик, а потім оформте замовлення.',
    noAnswer: {
        cash: 'Щось пішло не так. Спробуйте ще раз. Не впевнені, що ми отримали замовлення? Зателефонуйте нам.',
        online: 'Щось пішло не так. Перш ніж замовляти знову, перевірте, чи не списано вже гроші.',
    },
    orders: 'До ваших замовлень',
    payment: 'Оплата',
    pickup: {
        day: 'Дата',
        full: '{time} (зайнято)',
        gone: 'Час {time} уже недоступний. Оберіть інший.',
        note: 'Примітки',
        noteExample: 'Напр., без жиру, грубий фарш тощо.',
        noTimes:
            'Зараз немає вільного часу для самовивозу. <link>Зв’яжіться з нами.</link>',
        preorder:
            'У вашому замовленні є попереднє замовлення. Забрати можна лише: {day}.',
        time: 'Час',
        timeChoice: 'Оберіть час',
        title: 'Самовивіз',
    },
    pickupWindow:
        'Під час оформлення ви обираєте час самовивозу: через кожні {slot, plural, one {{slot} хвилину} few {{slot} хвилини} many {{slot} хвилин} other {{slot} хвилини}}, щонайменше через {lead, plural, one {{lead} хвилину} few {{lead} хвилини} many {{lead} хвилин} other {{lead} хвилини}} після замовлення й не більше ніж за {days, plural, one {{days} день} few {{days} дні} many {{days} днів} other {{days} дня}} наперед.',
    pointsGone:
        'Кількість ваших балів Mino щойно змінилася, і на цю знижку їх не вистачає. Ми прибрали знижку: перевірте суму й замовте ще раз.',
    steps: {
        details: 'Дані',
        filled: 'заповнено',
        label: 'Кроки',
        pickup: 'Видача',
    },
    summary: {
        change: 'Змінити кошик',
        hide: 'Сховати товари',
        show: 'Показати товари',
        title: 'Ваше замовлення',
    },
    testOrder: {
        button: 'До страв',
        text: 'Тепер ви можете зробити одне тестове замовлення.',
        title: 'Тестове замовлення',
    },
    title: 'Оформлення замовлення',
};
