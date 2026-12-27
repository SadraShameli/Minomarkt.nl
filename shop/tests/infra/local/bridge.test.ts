import { expect, it } from 'vitest';

import { openBridge } from '@minomarkt/infra/local/bridge';

const OTHER_ADDRESS = '::1';

it('brings what a container asks to the program on this computer', async () => {
    const program = Bun.serve({
        fetch: () => new Response('here'),
        hostname: '127.0.0.1',
        port: 0,
    });
    const bridge = openBridge(Number(program.port), OTHER_ADDRESS);

    await expect
        .poll(async () => {
            const answer = await fetch(
                `http://[${OTHER_ADDRESS}]:${program.port}/`,
            ).catch(() => null);
            return answer?.text();
        })
        .toBe('here');
    bridge.close();
    await program.stop(true);
});
