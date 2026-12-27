import type { review as source } from '@minomarkt/emails/texts/nl/review';
import type { Translated } from '@minomarkt/shared/translated';

export const review: Translated<typeof source> = {
    dish: 'Oceń: {dish}',
    google: 'Chcesz podzielić się opinią także w Google? Dzięki temu inni łatwiej nas znajdą.',
    googleButton: 'Napisz opinię w Google',
    question: 'Dasz nam znać, jak Ci smakowało?',
    stop: 'Dostajesz tę wiadomość, bo Twoje zamówienie zostało u nas odebrane. Nie chcesz próśb o opinię? <link>Wypisz się</link>',
    subject: 'Jak smakowało zamówienie {number}?',
    text: 'Dziękujemy za zamówienie u nas. Jesteśmy ciekawi, jak Ci smakowało.',
};
