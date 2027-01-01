import type {
    ProviderSearchQuery,
    ResolvedSearchIndexDefinition,
    SearchDeleteDocumentsInput,
    SearchDocument,
    SearchIndexInfo,
    SearchResult,
    SearchTask,
} from '@medusajs/framework/types';
import {
    AbstractSearchProviderService,
    MedusaError,
} from '@medusajs/framework/utils';
import type { Algoliasearch, BatchResponse } from 'algoliasearch';
import { z } from 'zod';

import { openAlgolia } from './client';
import { putSettings } from './put-settings';

const NOT_FOUND = 404;
const DEFAULT_TAKE = 20;

const ProviderOptions = z.object({ index_prefix: z.string().min(1) });
type ProviderOptions = z.infer<typeof ProviderOptions>;

const ById = z.strictObject({
    id: z.union([
        z.string().transform((id) => [id]),
        z.array(z.string()),
        z
            .strictObject({ $in: z.array(z.string()) })
            .transform(({ $in }) => $in),
    ]),
});

const MissingAnswer = z.object({ status: z.literal(NOT_FOUND) });

function refuse(message: string): never {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, message);
}

function noList(message: string): never {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, message);
}

async function ask<Answer>(
    list: string,
    question: () => Promise<Answer>,
): Promise<Answer> {
    try {
        return await question();
    } catch (error) {
        if (MissingAnswer.safeParse(error).success) {
            noList(`Algolia has no list "${list}".`);
        }
        throw error;
    }
}

const InventoryPage = z.object({
    cursor: z.string().min(1).optional(),
    hits: z.array(z.looseObject({ objectID: z.string().min(1) })),
});

async function readInventory(
    client: Algoliasearch,
    indexName: string,
    attributesToRetrieve: string[],
    skip: number,
    take: number,
) {
    const hits: z.infer<typeof InventoryPage>['hits'] = [];
    let count = 0;
    let cursor: string | undefined;
    do {
        const page = InventoryPage.parse(
            await client.browse({
                indexName,
                browseParams: cursor ? { cursor } : { attributesToRetrieve },
            }),
        );
        for (const hit of page.hits) {
            if (count >= skip && hits.length < take) {
                hits.push(hit);
            }
            count += 1;
        }
        cursor = page.cursor;
    } while (cursor);
    return { hits, nbHits: count };
}

function done(index: string): SearchTask {
    return { index, status: 'succeeded' };
}

function taskOf(index: string, answers: readonly BatchResponse[]): SearchTask {
    const newest = answers.at(-1);
    return newest === undefined
        ? done(index)
        : { id: String(newest.taskID), index, status: 'enqueued' };
}

function refuseWhatIsUnknown(input: ProviderSearchQuery): void {
    const { cursor, order } = input.pagination ?? {};
    const asked = Object.entries({
        filters: input.filters,
        order,
        cursor,
        ...input.search_options,
    }).filter(([, value]) => value !== undefined);
    if (asked.length > 0) {
        refuse(
            `Our Algolia provider does not know: ${asked
                .map(([name]) => name)
                .join(', ')}.`,
        );
    }
}

export class AlgoliaService extends AbstractSearchProviderService {
    static override identifier = 'algolia';

    readonly #beginning: string;

    constructor(_container: unknown, options: ProviderOptions) {
        super();
        this.#beginning = `${ProviderOptions.parse(options).index_prefix}_`;
    }

    async #open(list: string): Promise<Algoliasearch | null> {
        if (!list.startsWith(this.#beginning)) {
            noList(`The list "${list}" at Algolia is not ours.`);
        }
        return openAlgolia(list);
    }

    override async upsertIndex({
        index,
    }: {
        index: ResolvedSearchIndexDefinition;
    }): Promise<SearchTask> {
        const indexName = index.physical_name;
        const client = await this.#open(indexName);
        if (client === null) {
            return done(indexName);
        }
        await putSettings(client, indexName, index.settings);
        return done(indexName);
    }

    override async upsertDocuments({
        documents,
        index,
    }: {
        index: string;
        definition: ResolvedSearchIndexDefinition;
        documents: SearchDocument[];
    }): Promise<SearchTask> {
        const client = await this.#open(index);
        if (client === null) {
            return done(index);
        }
        const answers = await ask(index, () =>
            client.saveObjects({
                indexName: index,
                objects: documents.map(({ id, ...fields }) => ({
                    ...fields,
                    objectID: id,
                })),
            }),
        );
        return taskOf(index, answers);
    }

    override async deleteDocuments({
        filters,
        index,
    }: SearchDeleteDocumentsInput): Promise<SearchTask> {
        const wanted = ById.safeParse(filters);
        if (!wanted.success) {
            refuse('Our Algolia provider deletes documents only by id.');
        }
        const client = await this.#open(index);
        if (client === null) {
            return done(index);
        }
        const answers = await ask(index, () =>
            client.deleteObjects({
                indexName: index,
                objectIDs: wanted.data.id,
            }),
        );
        return taskOf(index, answers);
    }

    override async clearIndex({
        index,
    }: {
        index: string;
    }): Promise<SearchTask> {
        const client = await this.#open(index);
        if (client === null) {
            return done(index);
        }
        const { taskID } = await ask(index, () =>
            client.clearObjects({ indexName: index }),
        );
        return { id: String(taskID), index, status: 'enqueued' };
    }

    override async deleteIndex({
        index,
    }: {
        index: string;
    }): Promise<SearchTask> {
        const client = await this.#open(index);
        if (client === null) {
            return done(index);
        }
        const { taskID } = await ask(index, () =>
            client.deleteIndex({ indexName: index }),
        );
        return { id: String(taskID), index, status: 'enqueued' };
    }

    override async listIndexes(): Promise<SearchIndexInfo[]> {
        const client = await this.#open(this.#beginning);
        if (client === null) {
            return [];
        }
        const { items } = await client.listIndices();
        return items
            .filter(({ name }) => name.startsWith(this.#beginning))
            .map(({ entries, name }) => ({
                name,
                provider: AlgoliaService.identifier,
                document_count: entries,
            }));
    }

    override async search(input: ProviderSearchQuery): Promise<SearchResult> {
        refuseWhatIsUnknown(input);
        const list = input.index.physical_name;
        const skip = input.pagination?.skip ?? 0;
        const take = input.pagination?.take ?? DEFAULT_TAKE;
        const wanted = input.attributes_to_retrieve;
        const client = await this.#open(list);
        if (client === null) {
            return {
                hits: [],
                metadata: { skip, take, count: 0 },
            };
        }
        const query = input.q?.trim();
        const answer = await ask(list, async () => {
            if (!query) {
                return readInventory(client, list, wanted, skip, take);
            }
            return client.searchSingleIndex({
                indexName: list,
                searchParams: {
                    query,
                    offset: skip,
                    length: take,
                    attributesToRetrieve: wanted,
                    attributesToHighlight: [],
                    analytics: false,
                    clickAnalytics: false,
                },
            });
        });
        return {
            hits: answer.hits.map((hit) => ({
                id: hit.objectID,
                document: {
                    ...Object.fromEntries(
                        Object.entries(hit).filter(([name]) =>
                            wanted.includes(name),
                        ),
                    ),
                    id: hit.objectID,
                },
            })),
            metadata: { skip, take, count: answer.nbHits ?? null },
        };
    }

    async waitForTask(task: SearchTask): Promise<SearchTask> {
        const { id, index } = task;
        if (id === undefined || index === undefined) {
            return refuse('A task of Algolia needs its number and list.');
        }
        const client = await this.#open(index);
        if (client !== null) {
            await ask(index, () =>
                client.waitForTask({ indexName: index, taskID: Number(id) }),
            );
        }
        return { ...task, status: 'succeeded' };
    }
}
