import { constants } from 'node:fs';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { readSetting } from './e2e/fixtures/settings.ts';
import { localAddress, withCopy, withEmptyRedis } from './shop-copies.ts';

const REDIS_DATABASE = 13;

const folder = await mkdtemp(path.join(tmpdir(), 'mino-browser-'));
try {
    const media = path.join(folder, 'media');
    await cp(readSetting('MEDIA_FOLDER'), media, {
        mode: constants.COPYFILE_FICLONE,
        recursive: true,
    });
    process.exitCode = await withEmptyRedis(REDIS_DATABASE, (redis) =>
        withCopy(localAddress('MEDUSA_DATABASE_URL'), (shop) =>
            withCopy(localAddress('PAYLOAD_DATABASE_URL'), (site) => {
                const tests = Bun.spawn(
                    [
                        'bun',
                        'run',
                        'playwright',
                        'test',
                        ...process.argv.slice(2),
                    ],
                    {
                        env: {
                            ...process.env,
                            BROWSER_REDIS_URL: redis,
                            GATE_FOLDER: folder,
                            MEDIA_FOLDER: media,
                            MEDUSA_DATABASE_URL: shop,
                            PAYLOAD_DATABASE_URL: site,
                        },
                        stdio: ['inherit', 'inherit', 'inherit'],
                    },
                );
                return tests.exited;
            }),
        ),
    );
} finally {
    await rm(folder, { force: true, recursive: true });
}
