import { request } from 'node:https';

import { SITE } from './run.ts';

const PATIENCE = 90_000;
const OK = 200;

function visit(port: number, url: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const { pathname } = new URL(url);
        request(
            {
                headers: { Host: SITE.host },
                host: '127.0.0.1',
                path: pathname,
                port,
                rejectUnauthorized: false,
                servername: SITE.host,
                timeout: PATIENCE,
            },
            (answer) => {
                answer.resume();
                answer.on('end', () => {
                    if (answer.statusCode === OK) {
                        resolve();
                    } else {
                        reject(
                            new Error(
                                `${pathname} answers ${answer.statusCode}.`,
                            ),
                        );
                    }
                });
            },
        )
            .on('timeout', () =>
                reject(new Error(`${pathname} does not answer.`)),
            )
            .on('error', reject)
            .end();
    });
}

export async function warmUp(
    port: number,
    urls: readonly string[],
): Promise<void> {
    for (const url of urls) {
        await visit(port, url);
    }
}
