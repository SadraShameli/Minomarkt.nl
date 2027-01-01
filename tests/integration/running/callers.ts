import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { OutsideService } from '@minomarkt/shared/mode';

import { SHOP_FOLDER } from '../places.ts';

const OWN_PROGRAM = 'own_program';
const PRINTER = 'printer';

type Reach = OutsideService | typeof OWN_PROGRAM | typeof PRINTER;

const OPENS_A_CALL =
    /(?<![\w.])fetch\(|\b(?:algoliasearch|insightsClient|liteClient)\(|new (?:Api|Bot|BrevoClient|Lettermint|MollieClient|OAuth2Client|OTLP\w+Exporter)\b|createElement\('script'\)|<Script\b|<APIProvider\b|import\('search-insights'\)/;

const SOURCE = /^(?:apps|packages)\/[^/]+\/src\/.+\.tsx?$/;

export const CALLERS: Readonly<Record<string, Reach>> = {
    'apps/medusa/src/lib/traces.ts': OWN_PROGRAM,
    'packages/observability/src/figures.ts': OWN_PROGRAM,
    'packages/observability/src/log-lines.ts': OWN_PROGRAM,
    'packages/observability/src/profiles.ts': OWN_PROGRAM,
    'packages/observability/src/site-traces.ts': OWN_PROGRAM,
    'apps/medusa/src/admin/components/access/page-person.ts': OWN_PROGRAM,
    'apps/medusa/src/lib/ask-site.ts': OWN_PROGRAM,
    'apps/medusa/src/lib/brevo/client.ts': OutsideService.Brevo,
    'apps/medusa/src/lib/google/client.ts': OutsideService.Google,
    'apps/medusa/src/lib/postcode/client.ts': OutsideService.AddressLookup,
    'apps/medusa/src/modules/algolia/client.ts': OutsideService.Algolia,
    'apps/medusa/src/modules/bird/client.ts': OutsideService.Sms,
    'apps/medusa/src/modules/google-analytics/service.ts':
        OutsideService.Statistics,
    'apps/medusa/src/modules/lettermint/service.ts': OutsideService.Mail,
    'apps/medusa/src/modules/mollie/client.ts': OutsideService.Mollie,
    'apps/medusa/src/modules/telegram-chat/service.ts': OutsideService.Telegram,
    'apps/medusa/src/telegram/bot.ts': OutsideService.Telegram,
    'apps/medusa/src/telegram/connection.ts': OutsideService.Telegram,
    'apps/medusa/src/telegram/read-as-text.ts': OutsideService.Telegram,
    'apps/medusa/src/workflows/documents/render-document.ts': OWN_PROGRAM,
    'apps/medusa/src/workflows/measuring/forget.ts': OutsideService.Statistics,
    'apps/medusa/src/workflows/measuring/send-algolia-order.ts':
        OutsideService.Statistics,
    'apps/medusa/src/workflows/messages/test-mail.ts': OWN_PROGRAM,
    'apps/medusa/src/workflows/settings/ask-service.ts':
        OutsideService.KeyCheck,
    'apps/web/src/components/human-check/human-check.tsx': OWN_PROGRAM,
    'apps/web/src/server/human-check.ts': OutsideService.HumanCheck,
    'apps/web/src/components/frame/keep-presses.ts': OWN_PROGRAM,
    'apps/web/src/components/map/started-map.tsx': OutsideService.Google,
    'apps/web/src/content/hooks/refresh.ts': OWN_PROGRAM,
    'apps/web/src/content/tools/photos.ts': OWN_PROGRAM,
    'apps/web/src/content/utilities/ask-shop-about-photo.ts': OWN_PROGRAM,
    'apps/web/src/features/addresses/answer-for.ts': OWN_PROGRAM,
    'apps/web/src/features/measuring/customer-reviews.tsx':
        OutsideService.Statistics,
    'apps/web/src/features/measuring/follow-consent.ts': OWN_PROGRAM,
    'apps/web/src/features/measuring/tag-manager.tsx':
        OutsideService.Statistics,
    'apps/web/src/features/menu-designs/files/ask-file.ts': OWN_PROGRAM,
    'apps/web/src/features/menu-designs/files/make-file.ts': OWN_PROGRAM,
    'apps/web/src/features/order/pay/mollie-script.ts': OutsideService.Mollie,
    'apps/web/src/features/search/search-clicks.ts': OutsideService.Statistics,
    'apps/web/src/features/search/search-client.ts': OutsideService.Algolia,
    'apps/web/src/features/search/server/search-algolia.ts':
        OutsideService.Algolia,
    'apps/web/src/lib/query/ask-site.ts': OWN_PROGRAM,
    'apps/web/src/server/shop.ts': OWN_PROGRAM,
    'apps/print-connector/src/connector-client.ts': OWN_PROGRAM,
    'apps/print-connector/src/ipp-client.ts': PRINTER,
};

export function findCallers(): string[] {
    return ['apps', 'packages']
        .flatMap((folder) =>
            readdirSync(path.join(SHOP_FOLDER, folder)).map((name) =>
                path.join(SHOP_FOLDER, folder, name, 'src'),
            ),
        )
        .flatMap((folder) =>
            readdirSync(folder, { recursive: true, withFileTypes: true }),
        )
        .filter((entry) => entry.isFile())
        .map(({ name, parentPath }) => path.join(parentPath, name))
        .filter(
            (file) =>
                SOURCE.test(path.relative(SHOP_FOLDER, file)) &&
                OPENS_A_CALL.test(readFileSync(file, 'utf8')),
        )
        .map((file) => path.relative(SHOP_FOLDER, file))
        .toSorted();
}
