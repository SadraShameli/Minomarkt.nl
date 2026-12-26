import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { handleSaved } from '../../telegram/updates.ts';

const listener = listen(
    ShopEvent.TelegramUpdate,
    'telegram/updates',
    ({ content: { updateId }, scope }) => handleSaved(scope, updateId),
    { foundBy: FinderJob.OrderAlerts },
);

export default listener;

export const config = listener.config;
