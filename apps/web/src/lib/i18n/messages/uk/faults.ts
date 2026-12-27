import type { Translated } from '@minomarkt/shared/translated';

import type { faults as source } from '~/lib/i18n/messages/nl/faults';

export const faults: Translated<typeof source> = {
    call: 'Зателефонувати за номером {phone}',
    general: 'Щось пішло не так. Спробуйте ще раз.',
    leaveAnyway: 'Усе одно вийти',
    leaveTitle: 'Вийти з цієї сторінки?',
    missingPart: 'Не вдалося завантажити цю частину.',
    noInternet: 'Немає інтернету. Спробуйте ще раз за мить.',
    number: 'Номер помилки:',
    outdated:
        'Сайт щойно оновився. Перезавантажте сторінку та спробуйте ще раз.',
    page: 'Не вдалося завантажити цю сторінку. Спробуйте ще раз або зателефонуйте нам.',
    reload: 'Оновити сторінку',
    reloadAnyway: 'Усе одно оновити',
    retry: 'Спробувати ще раз',
    stay: 'Залишитися',
    title: 'Щось пішло не так',
    tooSlow: 'Це триває надто довго. Перевірте інтернет і спробуйте ще раз.',
    typedIsLost: 'Те, що ви ввели, буде втрачено.',
    undo: 'Скасувати',
};
