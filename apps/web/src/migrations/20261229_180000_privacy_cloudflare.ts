import { LOCALES } from '@minomarkt/shared/values/locale';
import {
    type MigrateDownArgs,
    type MigrateUpArgs,
    sql,
} from '@payloadcms/db-postgres';
import type { Payload, PayloadRequest } from 'payload';
import * as z from 'zod';

import {
    addCloudflare,
    PrivacyOutcome,
} from '~/content/utilities/privacy-cloudflare';
import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';

const Id = z.number().int();
const Links = z.object({ privacy: Id.nullish() });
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

async function findPrivacyPage(
    payload: Payload,
    req: PayloadRequest,
): Promise<number | null> {
    const chosen = Links.parse(
        await payload.findGlobal({ depth: 0, req, slug: 'page-links' }),
    ).privacy;
    if (chosen) {
        return chosen;
    }
    const { docs } = await payload.find({
        collection: 'pages',
        depth: 0,
        limit: 1,
        locale: 'nl',
        req,
        where: {
            address: { equals: USUAL_ADDRESSES.privacy.replaceAll('/', '') },
        },
    });
    return docs[0] ? Id.parse(docs[0].id) : null;
}

export async function up({
    db,
    payload,
    req,
}: MigrateUpArgs): Promise<void> {
    const page = await findPrivacyPage(payload, req);
    if (page === null) {
        payload.logger.warn(
            'Cloudflare not added: there is no privacy page. Add the paragraph by hand.',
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
        const change = addCloudflare(text, _locale, now);
        if (change.outcome !== PrivacyOutcome.Added) {
            if (change.outcome === PrivacyOutcome.Present) {
                payload.logger.info(`Cloudflare is already on ${place}.`);
            } else {
                payload.logger.warn(
                    `Cloudflare not added to ${place}: the list with Backblaze was not found. Add the paragraph by hand.`,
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
        payload.logger.info(
            `Cloudflare added to ${place}${change.hasDate ? '' : ', without a new date: none was found at the top'}.`,
        );
    }
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
    payload.logger.warn(
        'The paragraph about Cloudflare stays: the owner edits the page in Payload.',
    );
}
