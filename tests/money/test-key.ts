import { TEST_KEY_PREFIX } from '@minomarkt/shared/mode';

const KEY_SETTING = 'MOLLIE_TEST_KEY';

export function requireTestKey(key: string | undefined): string {
    if (!key?.startsWith(TEST_KEY_PREFIX)) {
        throw new Error(
            `${KEY_SETTING} must start with ${TEST_KEY_PREFIX}.`,
        );
    }
    return key;
}
