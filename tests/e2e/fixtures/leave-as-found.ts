import { inDatabase } from '../access/own-staff.ts';
import { putKeyBack } from './mollie-key.ts';
import { putNewsletterFormBack } from './newsletter-form.ts';
import { readSetting } from './settings.ts';
import { OWN_COUPON } from './store.ts';

const OWN_EMAIL = String.raw`^[0-9a-f-]{36}@example\.test$`;
const OWN_ORDER = '^order_[0-9a-f-]{36}$';
const OWN_USER = '^user_[0-9a-f-]{36}$';

async function removeFromShop(): Promise<void> {
    const coupons = `${OWN_COUPON}%`;
    await inDatabase((sql) =>
        sql.begin(async (work) => {
            await work`delete from "auth_identity" where "id" in (select "auth_identity_id" from "provider_identity" where "entity_id" ~ ${OWN_EMAIL})`;
            await work`delete from "staff_account" where "staff_member_id" in (select "id" from "staff_member" where "email" ~ ${OWN_EMAIL})`;
            await work`delete from "staff_member" where "email" ~ ${OWN_EMAIL}`;
            await work`delete from "user" where "email" ~ ${OWN_EMAIL}`;
            await work`delete from "invite" where "email" ~ ${OWN_EMAIL}`;
            await work`delete from "pickup_booking" where "order_id" ~ ${OWN_ORDER}`;
            await work`delete from "coupon_use" where "order_id" ~ ${OWN_ORDER}`;
            await work`delete from "review" where "name" like 'Verzonnen %' or "text" like 'Verzonnen mening %'`;
            await work`update "promotion" set "status" = 'inactive', "deleted_at" = now() where "code" like ${coupons} and "deleted_at" is null`;
        }),
    );
}

async function removeFromContent(): Promise<void> {
    await using sql = new Bun.SQL(readSetting('PAYLOAD_DATABASE_URL'), {
        max: 1,
    });
    await sql`delete from "users" where "medusa_id" ~ ${OWN_USER}`;
}

export default async function leaveAsFound(): Promise<void> {
    await putKeyBack();
    await putNewsletterFormBack();
    await removeFromShop();
    await removeFromContent();
}
