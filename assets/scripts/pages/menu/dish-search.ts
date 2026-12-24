import {
    type AlgoliaConfig,
    algoliaConfig,
    clientFor,
    insightsFor,
} from '~/scripts/search/algolia';

export interface FoundDishes {
    ids: readonly string[];
    queryId: string | null;
}

const PRODUCTS_ONLY = 'postType:"product"';
const MOST_HITS = 1000;
const MOST_VIEWED = 20;

export class DishSearch {
    private readonly answers = new Map<string, FoundDishes>();

    private constructor(private readonly config: AlgoliaConfig) {}

    public static mount(form: HTMLElement): DishSearch | null {
        const {
            minoAlgoliaAppId: appId,
            minoAlgoliaApiKey: apiKey,
            minoAlgoliaIndex: indexName,
        } = form.dataset;
        const config = algoliaConfig(appId, apiKey, indexName);

        return config ? new DishSearch(config) : null;
    }

    public prepare(): void {
        clientFor(this.config).catch((error: unknown) => {
            console.error('[Mino Menu] Search could not be prepared', error);
        });
        void insightsFor(this.config);
    }

    public async find(word: string): Promise<FoundDishes> {
        const known = this.answers.get(word);
        if (known) {
            return known;
        }

        const [client, insights] = await Promise.all([
            clientFor(this.config),
            insightsFor(this.config),
        ]);
        const userToken = insights?.userToken();
        const response = await client.search({
            requests: [
                {
                    attributesToHighlight: [],
                    attributesToRetrieve: ['objectID'],
                    clickAnalytics: true,
                    filters: PRODUCTS_ONLY,
                    hitsPerPage: MOST_HITS,
                    indexName: this.config.indexName,
                    query: word,
                    ...(userToken === undefined ? {} : { userToken }),
                },
            ],
        });
        const [result] = response.results;
        if (result === undefined || !('hits' in result)) {
            throw new Error('Algolia answered without hits');
        }

        const found = {
            ids: result.hits.map((hit: { objectID: string }) => hit.objectID),
            queryId: result.queryID ?? null,
        };
        this.answers.set(word, found);

        return found;
    }

    public viewed({ ids }: FoundDishes): void {
        void insightsFor(this.config).then((insights) =>
            insights?.viewed(this.config.indexName, ids.slice(0, MOST_VIEWED)),
        );
    }

    public opened({ ids, queryId }: FoundDishes, objectId: string): void {
        void insightsFor(this.config).then((insights) =>
            insights?.clicked({
                attributable: true,
                indexName: this.config.indexName,
                objectId,
                position: ids.indexOf(objectId) + 1,
                queryId,
            }),
        );
    }
}
