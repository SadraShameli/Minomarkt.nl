import { channel } from 'node:diagnostics_channel';
import { createServer } from 'node:http';

import { expect, it, vi } from 'vitest';

vi.mock('@minomarkt/observability/logs', () => ({ cleanLogs: vi.fn() }));
vi.mock('@minomarkt/observability/sentry', () => ({ startReports: vi.fn() }));

it('keeps a quiet connection as long as it is told', async () => {
    vi.stubEnv('KEEP_ALIVE_TIMEOUT', '95000');
    await import('@minomarkt/medusa/instrument.mts');
    const server = createServer();
    channel('tracing:net.server.listen:asyncStart').publish({ server });
    expect(server.keepAliveTimeout).toBe(95_000);
    vi.unstubAllEnvs();
});
