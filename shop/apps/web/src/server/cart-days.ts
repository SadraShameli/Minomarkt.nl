import 'server-only';

import { OrderingSettings } from '@minomarkt/shared/settings/ordering';
import { isProblem } from '@minomarkt/shared/shapes/answers';

import type { CartDays } from '~/lib/cart-period';

import { readSettings } from './shop';

export async function readCartDays(): Promise<CartDays> {
    const settings = await readSettings();
    return isProblem(settings)
        ? OrderingSettings.parse({})
        : settings.ordering;
}
