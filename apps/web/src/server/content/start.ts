import 'server-only';

import { forNobody } from '@minomarkt/observability/caller';
import { captureError } from '@minomarkt/observability/logger';

export async function startContent(): Promise<void> {
    await forNobody(async () => {
        try {
            const { openPayload } = await import('./read');
            await openPayload();
        } catch (error) {
            captureError(error, { tag: 'content-database' });
        }
    });
}
