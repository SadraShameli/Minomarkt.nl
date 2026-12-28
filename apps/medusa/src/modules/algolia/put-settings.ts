import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { Algoliasearch, IndexSettings, SynonymHit } from 'algoliasearch';
import { z } from 'zod';

import { Compound, writeCompounds } from '~/workflows/search/compounds';

const Fields = z.record(z.string(), z.unknown());

function isFields(value: unknown): boolean {
    return Fields.safeParse(value).success;
}

export const AlgoliaOptions = z.object({
    settings: z.custom<IndexSettings>(isFields),
    synonyms: z.array(z.custom<SynonymHit>(isFields)),
    compounds: z.array(Compound),
});

export type AlgoliaOptions = z.infer<typeof AlgoliaOptions>;

const Definition = z.object({
    provider_options: z.object({ algolia: AlgoliaOptions }),
});

export async function putSettings(
    client: Algoliasearch,
    indexName: string,
    definition: unknown,
): Promise<AlgoliaOptions> {
    const options = Definition.parse(definition).provider_options.algolia;
    const { compounds, synonyms } = options;
    if (compounds.length > 0 && mayLeave(OutsideService.Algolia)) {
        await writeCompounds(client, compounds);
    }
    await client.setSettings({
        indexName,
        indexSettings: options.settings,
    });
    if (synonyms.length > 0) {
        await client.saveSynonyms({
            indexName,
            synonymHit: synonyms,
            replaceExistingSynonyms: true,
        });
    }
    return options;
}
