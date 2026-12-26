import { ShopDetails } from '@minomarkt/emails';
import { MAIL_LOGO } from '@minomarkt/emails/lib/addresses';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readEnvironment } from '../../environment.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

export async function readShopDetails(): Promise<ShopDetails> {
    const { address, email, kvk, logo, phone } = await readSettings(
        SettingGroup.Company,
    );
    const { DASHBOARD_ADDRESS, SITE_ADDRESS } = readEnvironment();
    return ShopDetails.parse({
        address,
        dashboardUrl: new URL('/app', DASHBOARD_ADDRESS).href,
        email,
        kvk,
        logoUrl: logo ? new URL(MAIL_LOGO, SITE_ADDRESS).href : null,
        name: SHOP_NAME,
        phone,
        siteUrl: SITE_ADDRESS,
    });
}
