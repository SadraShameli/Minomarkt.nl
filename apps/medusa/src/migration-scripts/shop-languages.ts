import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { updateStoresWorkflow } from '@medusajs/medusa/core-flows';
import {
    DEFAULT_LOCALE,
    LANGUAGES,
    LOCALES,
} from '@minomarkt/shared/values/locale';

const TRANSLATED = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

export default async function makeShopLanguages({
    container,
}: {
    container: MedusaContainer;
}): Promise<void> {
    const translations = container.resolve(Modules.TRANSLATION);
    const known = await translations.listLocales({ code: TRANSLATED });
    const codes = new Set(known.map(({ code }) => code));
    await translations.createLocales(
        TRANSLATED.filter((code) => !codes.has(code)).map((code) => ({
            code,
            name: LANGUAGES[code].name,
        })),
    );
    const stores = await container.resolve(Modules.STORE).listStores();
    await updateStoresWorkflow(container).run({
        input: {
            selector: { id: stores.map(({ id }) => id) },
            update: {
                supported_locales: TRANSLATED.map((locale_code) => ({
                    locale_code,
                })),
            },
        },
    });
}
