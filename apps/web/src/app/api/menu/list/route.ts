import { isProblem } from '@minomarkt/shared/shapes/answers';
import { connection } from 'next/server';

import { NEVER_KEPT, refuse } from '~/app/api/requests/refuse';
import { DishList } from '~/features/menu/catalogue/dish-list';
import { listedDishes } from '~/features/menu/catalogue/filter-dishes';
import { readMenu } from '~/server/shop';

export async function GET(): Promise<Response> {
    await connection();
    const menu = await readMenu();
    return isProblem(menu)
        ? refuse(menu)
        : Response.json(DishList.parse({ dishes: listedDishes(menu) }), {
              headers: NEVER_KEPT,
          });
}
