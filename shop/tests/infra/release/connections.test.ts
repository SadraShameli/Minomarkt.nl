import { expect, it } from 'vitest';

import { CONNECTIONS } from '@minomarkt/medusa/src/database-pool';
import { CONTENT_CONNECTIONS } from '@minomarkt/web/src/database-pool';
import { findService } from './read-compose.ts';

const KEPT_FOR_POSTGRES = 3;
const SHORT_QUESTIONS = 10;

it('all programs fit in PostgreSQL during a release', () => {
    const setting = findService('database').command.find((word) =>
        word.startsWith('-cmax_connections='),
    );
    const programs =
        CONNECTIONS.server + CONNECTIONS.worker + CONTENT_CONNECTIONS;
    const secondCopy = Math.max(CONNECTIONS.server, CONTENT_CONNECTIONS);
    const oneCommand = CONNECTIONS.server;

    expect(
        programs + secondCopy + oneCommand + SHORT_QUESTIONS,
    ).toBeLessThanOrEqual(
        Number(setting?.split('=')[1]) - KEPT_FOR_POSTGRES,
    );
});
