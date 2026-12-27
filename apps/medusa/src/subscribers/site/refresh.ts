import { ShopEvent } from '@minomarkt/shared/events';

import { tellSite } from '~/lib/ask-site';
import { listen } from '~/lib/listen';

const listener = listen(
    [ShopEvent.DishChanged, ShopEvent.SettingsChanged],
    'site/refresh',
    ({ content, event }) => tellSite('/internal/refresh', { content, event }),
);

export default listener;
export const config = listener.config;
