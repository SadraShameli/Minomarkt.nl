import type { MailDish } from '@minomarkt/emails/lib/values';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';

export function mailDishOf({
    id,
    name,
    offer,
    photo,
    priceCents,
}: Dish): MailDish {
    return {
        choices: [],
        id,
        name,
        photo,
        priceCents: offer?.priceCents ?? priceCents,
    };
}
