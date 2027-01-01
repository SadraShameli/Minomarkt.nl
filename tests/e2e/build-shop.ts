import { readMode, ShopMode } from '@minomarkt/shared/mode';

import { requireTestKey } from '../money/test-key.ts';
import { REPORTS_DSN } from './fixtures/own-programs.ts';

const build = Bun.spawn(['bun', 'run', 'build'], {
    env: {
        ...process.env,
        NEXT_PUBLIC_SENTRY_DSN: REPORTS_DSN,
        SENTRY_AUTH_TOKEN: '',
    },
    stdio: ['inherit', 'inherit', 'inherit'],
});

const status = await build.exited;
if (status !== 0) {
    throw new Error(`Shop build failed with status ${status}`);
}

if (readMode() === ShopMode.Local) {
    if (process.env.MOLLIE_TEST_KEY) {
        requireTestKey(process.env.MOLLIE_TEST_KEY);
        const provider = Bun.spawn(
            [
                'bun',
                'tests/own-stores.ts',
                '--with-data',
                'playwright',
                'test',
                'checkout/payment-return.spec.ts',
                'checkout/card.spec.ts',
                '--project=computer chromium',
                '--project=phone chromium',
                '--workers=1',
            ],
            {
                env: {
                    ...process.env,
                    BREVO_API_ROOT: '',
                    GOOGLE_API_ROOT: '',
                    MOLLIE_API_ENDPOINT: '',
                    MOLLIE_BROWSER_TEST: '1',
                    SHOP_MODE: ShopMode.Test,
                    TELEGRAM_API_ROOT: '',
                    TEST_RECEIVERS: '',
                },
                stdio: ['inherit', 'inherit', 'inherit'],
            },
        );
        process.exitCode = await provider.exited;
    } else {
        console.warn('No MOLLIE_TEST_KEY. Running simulator checkout only.');
    }
}
