import type { Dish } from '@minomarkt/shared/shapes/catalogue';

import type { PhotoView } from '~/content/utilities/photo-from-media';

export function dishPhotos(
    ids: readonly string[],
    dishes: readonly Pick<Dish, 'id' | 'name' | 'photo'>[],
    most: number,
): PhotoView[] {
    return [...new Set(ids)]
        .flatMap((wantedId) => dishes.filter(({ id }) => id === wantedId))
        .flatMap(({ name, photo }) =>
            photo === null
                ? []
                : [
                      {
                          ...photo,
                          alternativeText: photo.alternativeText || name,
                      },
                  ],
        )
        .slice(0, most);
}
