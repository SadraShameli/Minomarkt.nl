import { ShopMode } from '@minomarkt/shared/mode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cardSettingsOf } from '~/features/order/pay/card-settings';

const KEYS = {
    googleMapsKey: '',
    googleMapsPlaceId: '',
    googleMapsPlaceName: '',
    shopGoogleMapsPlaceId: '',
    mollieProfileId: 'pfl_example',
    mollieTestMode: true,
};

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('whether a card may be typed', () => {
    it.each([
        [ShopMode.Local, true, false],
        [ShopMode.Test, true, true],
        [ShopMode.Test, false, false],
        [ShopMode.Live, false, true],
    ])('in %s with test mode %s: %s', (mode, mollieTestMode, may) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(cardSettingsOf({ ...KEYS, mollieTestMode })).toEqual(
            may ? { profileId: 'pfl_example', testMode: mollieTestMode } : null,
        );
    });

    it('needs the profile number', () => {
        vi.stubEnv('SHOP_MODE', ShopMode.Live);
        expect(cardSettingsOf({ ...KEYS, mollieProfileId: '' })).toBeNull();
    });
});
