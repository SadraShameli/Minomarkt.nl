import { ShopEvent } from '@minomarkt/shared/events';

import { readEnvironment } from '../../environment.ts';
import { listen } from '../../lib/listen.ts';

const LONGEST_ANSWER_MS = 5000;

const listener = listen(
    [ShopEvent.DishChanged, ShopEvent.SettingsChanged],
    'site/refresh',
    async ({ content, event }) => {
        const { SITE_KEY, SITE_URL } = readEnvironment();
        const answer = await fetch(new URL('/internal/refresh', SITE_URL), {
            body: JSON.stringify({ content, event }),
            headers: {
                'content-type': 'application/json',
                'x-site-key': SITE_KEY,
            },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
        });
        if (!answer.ok) {
            throw new Error(`The site was not refreshed: ${answer.status}.`);
        }
    },
    { foundBy: { none: 'the site keeps nothing longer than 60 seconds' } },
);

export default listener;
export const config = listener.config;
