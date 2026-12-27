import { type Dish, DishCard } from '@minomarkt/shared/shapes/catalogue';

export type PageDish = DishCard & Pick<Dish, 'photos' | 'stock'>;

export function pageDishOf(dish: Dish): PageDish {
    return {
        ...DishCard.parse(dish),
        photos: dish.photos,
        stock: dish.stock,
    };
}
