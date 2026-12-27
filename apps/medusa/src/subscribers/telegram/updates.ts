import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { handleSaved } from '~/telegram/updates';

const listener = listen(
    ShopEvent.TelegramUpdate,
    'telegram/updates',
    ({ content: { updateId }, scope }) => handleSaved(scope, updateId),
);

export default listener;

export const config = listener.config;
