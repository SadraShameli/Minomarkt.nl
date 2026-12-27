import 'server-only';

import { cache } from 'react';

import { readOwnAllergens } from '~/server/shop';

export const readAllergensOnce = cache(readOwnAllergens);
