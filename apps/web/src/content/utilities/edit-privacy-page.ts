import { type Locale, LOCALES } from '@minomarkt/shared/values/locale';
import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres';
import * as z from 'zod';

import { type PrivacyChange, PrivacyOutcome } from './privacy-text';
import { USUAL_ADDRESSES } from './usual-addresses';

const Id = z.number().int();
const Pages = z.object({ rows: z.array(z.object({ id: Id.nullable() })) });
const Rows = z.object({
    rows: z.array(
        z.object({
            _locale: z.enum(LOCALES),
            id: Id,
            parent: Id,
            text: z.unknown(),
        }),
    ),
});

interface PrivacyEdit {
    readonly add: (stored: unknown, locale: Locale, now: Date) => PrivacyChange;
    readonly missing: string;
    readonly what: string;
}

async function findPrivacyPage(
    db: MigrateUpArgs['db'],
): Promise<number | null> {
    const address = USUAL_ADDRESSES.privacy.replaceAll('/', '');
    const { rows } = Pages.parse(
        await db.execute(sql`
            SELECT COALESCE(
                (SELECT "privacy_id" FROM "page_links" LIMIT 1),
                (SELECT "_parent_id" FROM "pages_locales"
                    WHERE "_locale" = 'nl' AND "address" = ${address} LIMIT 1)
            ) AS "id"`),
    );
    return rows[0]?.id ?? null;
}

export async function editPrivacyPage(
    { db, payload }: Pick<MigrateUpArgs, 'db' | 'payload'>,
    { add, missing, what }: PrivacyEdit,
): Promise<void> {
    const page = await findPrivacyPage(db);
    if (page === null) {
        payload.logger.warn(
            `${what} not added: there is no privacy page. Add it by hand.`,
        );
        return;
    }
    const now = new Date();
    const shown = Rows.parse(
        await db.execute(sql`
            SELECT "id", "_locale", "_parent_id" AS "parent", "text"
            FROM "pages_locales" WHERE "_parent_id" = ${page}`),
    ).rows.map((row) => ({ ...row, isVersion: false }));
    const edited = Rows.parse(
        await db.execute(sql`
            SELECT "l"."id", "l"."_locale", "l"."_parent_id" AS "parent",
                "l"."version_text" AS "text"
            FROM "_pages_v_locales" "l"
            JOIN "_pages_v" "v" ON "v"."id" = "l"."_parent_id"
            WHERE "v"."parent_id" = ${page} AND "v"."latest"`),
    ).rows.map((row) => ({ ...row, isVersion: true }));

    for (const { _locale, id, isVersion, parent, text } of [
        ...shown,
        ...edited,
    ]) {
        const place = `the privacy page in "${_locale}"${isVersion ? ', in the editor' : ''}`;
        const change = add(text, _locale, now);
        if (change.outcome !== PrivacyOutcome.Added) {
            if (change.outcome === PrivacyOutcome.Present) {
                payload.logger.info(`${what} is already on ${place}.`);
            } else {
                payload.logger.warn(
                    `${what} not added to ${place}: ${missing} was not found. Add it by hand.`,
                );
            }
            continue;
        }
        const written = JSON.stringify(change.document);
        const moment = now.toISOString();
        if (isVersion) {
            await db.execute(sql`
                UPDATE "_pages_v_locales" SET "version_text" = ${written}::jsonb
                WHERE "id" = ${id}`);
            await db.execute(sql`
                UPDATE "_pages_v" SET "version_updated_at" = ${moment}
                WHERE "id" = ${parent}`);
        } else {
            await db.execute(sql`
                UPDATE "pages_locales" SET "text" = ${written}::jsonb
                WHERE "id" = ${id}`);
            await db.execute(sql`
                UPDATE "pages" SET "updated_at" = ${moment}
                WHERE "id" = ${parent}`);
        }
        for (const warning of change.warnings) {
            payload.logger.warn(`${warning} on ${place}. Correct it by hand.`);
        }
        payload.logger.info(`${what} added to ${place}.`);
    }
}
