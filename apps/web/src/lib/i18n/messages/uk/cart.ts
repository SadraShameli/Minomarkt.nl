import type { Translated } from '@minomarkt/shared/translated';

import type { cart as source } from '~/lib/i18n/messages/nl/cart';

export const cart: Translated<typeof source> = {
    again: {
        added: 'Знову додано: {count, plural, one {{count} товар} few {{count} товари} many {{count} товарів} other {{count} товару}}.',
        apart: '{name}: товари лежать у кошику окремо, без знижки за набір.',
        notAdded: '{name}: не додано.',
        notAsPackage: '{name}: не можна додати як набір.',
        nothing: 'Жоден товар із цього замовлення не вдалося додати знову.',
        notPossible: 'Не вдалося повторити це замовлення.',
        seeDish: 'Переглянути: {name}',
        seePackage: 'Переглянути набір',
        skipped: 'Деяких товарів зараз немає, тому ми їх пропустили: {names}',
    },
    amounts: {
        coupon: 'Промокод {code}',
        couponFor:
            'Промокод {code} ({pieces, plural, one {{pieces} товар} few {{pieces} товари} many {{pieces} товарів} other {{pieces} товару}})',
        deposit: 'Застава за тару',
        depositInside: 'з них застава за тару',
        points: 'Бали Mino',
        subtotal: 'Проміжний підсумок',
        total: 'Разом',
    },
    count: '<number>{count}</number> {count, plural, one {товар} few {товари} many {товарів} other {товару}}',
    coupon: {
        apply: 'Додати',
        label: 'Промокод',
        missing: 'Введіть промокод.',
    },
    dish: 'Страва',
    empty: {
        button: 'Замовити їжу',
        text: 'Оберіть щось смачне з наших страв.',
    },
    extras: 'Смачне доповнення',
    favourites: 'Улюблені страви',
    goOn: 'Назад до меню',
    line: {
        amount: '{name}: кількість',
        change: 'Змінити',
        changeName: 'Змінити: {name}',
        pickupOn: 'Самовивіз: {day}',
        pieces: 'Кількість: {pieces}',
        remove: 'Прибрати: {name}',
        removePackage: 'Прибрати набір: {name}',
        saving: 'Ви заощаджуєте <amount>{amount}</amount>',
    },
    notices: {
        points: 'Кількість ваших балів Mino змінилася. Перевірте знижку.',
        unpaid: 'Це замовлення ще не оплачено.',
    },
    overview: {
        checkOut: 'Оформити',
        firstPickup: 'Найближчий самовивіз: {day} · {time}',
        noServiceCosts: 'Самовивіз без сервісного збору',
        noTimes: 'Немає вільного часу. <link>Зв’яжіться з нами.</link>',
        title: 'Підсумок',
    },
    packages: 'Перегляньте наші набори',
    period: {
        both: '{days, plural, one {{days} день} few {{days} дні} many {{days} днів} other {{days} дня}}, з кабінетом {accountDays, plural, one {{accountDays} день} few {{accountDays} дні} many {{accountDays} днів} other {{accountDays} дня}}',
        same: '{days, plural, one {{days} день} few {{days} дні} many {{days} днів} other {{days} дня}}',
    },
    placed: 'Переглянути замовлення',
    points: {
        guest: 'З кабінетом ви збираєте бали Mino з кожним замовленням.',
        guestEarns:
            'З кабінетом ви отримаєте за це замовлення <points>{earned}</points> {earned, plural, one {бал Mino} few {бали Mino} many {балів Mino} other {бала Mino}} (<amount>{amount}</amount>).',
        memberEarns:
            'За це замовлення ви отримаєте <points>{earned}</points> {earned, plural, one {бал Mino} few {бали Mino} many {балів Mino} other {бала Mino}} (<amount>{amount}</amount>).',
        needed: 'Ще <points>{needed}</points> {needed, plural, one {бал} few {бали} many {балів} other {бала}} до знижки <amount>{amount}</amount>',
        progress: 'Скільки зібрано до знижки за бали Mino',
        progressValue:
            '{balance} з {goal} {goal, plural, one {бала} few {балів} many {балів} other {бала}}',
        signIn: 'Увійти або створити кабінет',
        spend: 'Обміняти бали',
        spendable:
            'У вас {balance} {balance, plural, one {бал Mino} few {бали Mino} many {балів Mino} other {бала Mino}}. Обміняйте на знижку <amount>{amount}</amount>.',
    },
    retry: 'Спробувати ще раз',
    updated:
        'Кошик оновлено: {count, plural, one {{count} товар} few {{count} товари} many {{count} товарів} other {{count} товару}}, разом {total}',
    welcome: {
        applied: 'Вітальна знижка вже у вашому кошику.',
        available: 'Застосується в кошику автоматично.',
        conditions: {
            first: 'На ваше перше онлайн-замовлення в Mino.',
            last: 'Лише для онлайн-замовлень із самовивозом, не поєднується з іншими промокодами.',
            minimum: 'Для замовлень від {amount}.',
            until: 'Діє до {date} включно.',
        },
        copied: 'Скопійовано',
        copy: 'Копіювати',
        discount: 'знижки',
        label: '{amount} знижки',
        orCode: 'Або введіть промокод',
        order: 'Обрати страви',
        selected: 'Виділено',
        title: 'Вітаємо в Mino',
        toCart: 'Переглянути кошик',
        used: 'Вітальна знижка діє лише на перше онлайн-замовлення.',
    },
};
