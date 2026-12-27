import type { Translated } from '@minomarkt/shared/translated';

import type { menuBoard as source } from '~/lib/i18n/messages/nl/menu-board';

export const menuBoard: Translated<typeof source> = {
    add: {
        all:
            '{count, plural, =1 {Додати до чека} =2 {Додати обидва до чека} one {Додати всі ({count}) до чека} few {Додати всі ({count}) до чека} many {Додати всі ({count}) до чека} other {Додати всі ({count}) до чека}}',
        page: 'Лише ця сторінка',
        screen: 'Лише цей екран',
    },
    contents: {
        only: 'Лише {names}.',
        whole: 'Тут усе меню.',
    },
    count: {
        both: '{screens} і {pages}',
        pages:
            '{count, plural, one {{count} сторінка} few {{count} сторінки} many {{count} сторінок} other {{count} сторінки}}',
        screens:
            '{count, plural, one {{count} екран} few {{count} екрани} many {{count} екранів} other {{count} екрана}}',
    },
    download: {
        all: 'Завантажити все ({count})',
        allShort: 'Усе ({count})',
        busy: 'Зачекайте, готово {done} з {count}',
        close: 'Закрити',
        done: 'Завантажено {name}.',
        doneMany:
            'Завантажено {count, plural, one {{count} файл} few {{count} файли} many {{count} файлів} other {{count} файла}}, разом у {name}.',
        failed: 'Не все вдалося',
        notMade: 'Не вдалося зробити файл з екрана.',
        pages:
            'Завантажити {count, plural, one {{count} сторінку} few {{count} сторінки} many {{count} сторінок} other {{count} сторінки}}',
        retry: 'Спробувати ще раз',
        screens:
            'Завантажити {count, plural, one {{count} екран} few {{count} екрани} many {{count} екранів} other {{count} екрана}}',
        signIn: 'Увійдіть, щоб завантажити',
        signInShort: 'Увійти',
        some: 'Завантажити {count}',
        stop: 'Зупинити',
        stopped: 'Зупинено, нічого не завантажено.',
    },
    empty: 'Зараз немає готових макетів.',
    failed: 'Не вдалося завантажити меню.',
    faults: {
        line: '{screens}: {reason}',
        offline: 'немає інтернету.',
        other: 'не вдалося зробити файл.',
        photo: 'одне з фото не завантажується.',
        photoOf: 'не завантажується фото: {photo}.',
        signedOut: 'ви вже не в обліковому записі. Оновіть сторінку.',
    },
    files: {
        both: '{first} і {last}',
        ofKind: '{count} {kind}',
    },
    groups: {
        fold: 'Для складання',
        print: 'Для друку',
        tv: 'Для телевізора',
    },
    introduction:
        'Оберіть макет і завантажте його для телевізора або принтера. Завжди з актуальними цінами.',
    jump: 'Перейти до',
    next: 'Далі: {design}',
    onReceipt: 'У чеку',
    position: '{place} з {count}',
    previous: 'Назад: {design}',
    receipt: {
        again: 'Те саме, що минулого разу',
        clear: 'Очистити чек',
        cleared: 'Чек очищено',
        count: 'обрано {count}',
        empty: 'порожній',
        formats: 'Друкувати як',
        hint:
            'Поки порожньо. Оберіть «{button}» біля макета або завантажте все одразу.',
        remove: 'Прибрати з чека: {name}',
        removed: 'Прибрано з чека: {name}',
        title: 'Ваш чек',
    },
    remove: {
        all: 'Прибрати з чека',
        page: 'Прибрати цю сторінку',
        screen: 'Прибрати цей екран',
    },
    share: {
        pages:
            '{chosen} з {count, plural, one {{count} сторінки} few {{count} сторінок} many {{count} сторінок} other {{count} сторінки}}',
        screens:
            '{chosen} з {count, plural, one {{count} екрана} few {{count} екранів} many {{count} екранів} other {{count} екрана}}',
        wholePages:
            '{count, plural, =1 {{count} сторінка} one {усі {count} сторінка} few {усі {count} сторінки} many {усі {count} сторінок} other {усі {count} сторінки}}',
        wholeScreens:
            '{count, plural, =1 {{count} екран} one {усі {count} екран} few {усі {count} екрани} many {усі {count} екранів} other {усі {count} екрана}}',
    },
    size: '<part>{count},</part> <part>{size}</part>',
    sizes: {
        a4Folded: 'A4 складений',
        a4Portrait: 'A4 вертикально',
        a5Portrait: 'A5 вертикально',
        tv: '1920 × 1080',
    },
    theme: {
        dark: 'Темний',
        light: 'Світлий',
        title: 'Тло',
    },
    title: 'Меню для ТВ і друку',
    view: 'Переглянути: {screen}',
    withoutScripts:
        'Для меню цій сторінці потрібен JavaScript. Увімкніть його й спробуйте ще раз.',
};
