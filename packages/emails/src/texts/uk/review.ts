import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'Оцінити: {dish}',
    google: 'Поділитеся враженнями ще й у Google? Так іншим буде легше нас знайти.',
    googleButton: 'Написати відгук у Google',
    question: 'Розкажете, як вам смакувало?',
    stop: 'Ви отримали цей лист, бо забрали в нас замовлення. Не хочете запитів на відгук? <link>Відписатися</link>',
    subject: 'Як вам замовлення {number}?',
    text: 'Дякуємо, що замовили в нас. Нам цікаво, чи було вам смачно.',
};
