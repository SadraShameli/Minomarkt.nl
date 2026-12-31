import { readMode, ShopMode, TEST_KEY_PREFIX } from '@minomarkt/shared/mode';

const KEY_SETTING = 'MOLLIE_TEST_KEY';

export function requireTestKey(key: string | undefined): string {
    if (
        !key?.startsWith(TEST_KEY_PREFIX) ||
        !key.slice(TEST_KEY_PREFIX.length).trim()
    ) {
        throw new Error(`${KEY_SETTING} must be a Mollie test key.`);
    }
    return key;
}

if (import.meta.main) {
    if (readMode() !== ShopMode.Local) {
        throw new Error('Pre-merge checks require SHOP_MODE=local.');
    }
    requireTestKey(process.env.MOLLIE_TEST_KEY);
}
