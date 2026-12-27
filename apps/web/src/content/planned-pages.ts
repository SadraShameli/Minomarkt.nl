import { getPayload } from 'payload';

import config from '~/payload.config';

export async function startPlannedPages(): Promise<void> {
    try {
        await getPayload({ config, cron: true });
    } catch (error) {
        console.error('The clock for planned pages did not start.', error);
    }
}
