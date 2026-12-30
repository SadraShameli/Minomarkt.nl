import type { Translated } from '@minomarkt/shared/translated';

import type { offers as source } from '~/lib/i18n/messages/nl/offers';

export const offers: Translated<typeof source> = {
    all: 'Переглянути всі пропозиції',
    badge: 'Знижка {percent}',
    bag: 'Наповни пакет актуальними пропозиціями',
    coming: 'Наступні купони',
    deal: 'акція',
    discount: 'знижка',
    from: 'З {date}',
    label: 'Пропозиції',
    left: '{days, plural, =0 {Сьогодні останній день.} one {Залишився {days} день.} few {Залишилося {days} дні.} many {Залишилося {days} днів.} other {Залишилося {days} дня.}}',
    next: 'Наступна пропозиція',
    none: 'Зараз немає пропозицій. Зазирни згодом.',
    period: {
        day: 'Сьогодні',
        month: 'Цього місяця',
        week: 'Цього тижня',
    },
    previous: 'Попередня пропозиція',
    rail: '{count, plural, =1 {Один купон} one {{count} купон} =2 {Два купони} =3 {Три купони} few {{count} купони} many {{count} купонів} other {{count} купона}} і вітальна знижка {amount}',
    range: '{day}–{to}',
    rangeOfMonths: '{from} – {to}',
    see: 'Переглянути страву',
    today: 'Лише сьогодні.',
    until: 'Діє до: {date}.',
    welcome: {
        applied: 'У кошику',
        code: 'Твій код',
        copied: 'Скопійовано',
        copy: 'Скопіювати код',
        first: 'Перше замовлення',
        selected: 'Виділено',
        tab: 'Вітаємо',
        table: 'Знижка {amount} на перше онлайн-замовлення',
        tag: 'Перший пакет? Знижка {amount}',
        tear: 'Відірвати й скопіювати',
        ticket: 'Вітаємо! Знижка на перше онлайн-замовлення',
        used: 'Використано',
        usedTitle: 'Твою вітальну знижку вже використано',
    },
};
