<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Content\PostStatus;
use App\Search\SearchablePostTypes;

final readonly class AlgoliaIndexer
{
    private const string FINGERPRINT_META = '_mino_algolia_fingerprint';

    private const int BATCH_SIZE = 500;

    public function __construct(
        private AlgoliaClient $client,
        private AlgoliaIndex $index = AlgoliaIndex::Content,
        private AlgoliaRecordFactory $records = new AlgoliaRecordFactory(),
    ) {
    }

    public function configure(): void
    {
        $indexName = $this->index->name();
        $this->client->waitForTask($indexName, $this->client->setSettings($indexName, AlgoliaIndexSettings::settings()));
        $this->client->waitForTask($indexName, $this->client->replaceSynonyms($indexName, AlgoliaIndexSettings::synonyms()));
    }

    /**
     * @param list<int> $postIds
     */
    public function sync(array $postIds): AlgoliaSyncResult
    {
        $indexName = $this->index->name();
        $operations = [];
        $fingerprints = [];
        $removed = [];

        foreach (array_values(array_unique($postIds)) as $postId) {
            $post = get_post($postId);
            $record = $post instanceof \WP_Post ? $this->records->fromPost($post) : null;

            if ($record === null) {
                if (!$post instanceof \WP_Post || get_post_meta($postId, self::FINGERPRINT_META, true) !== '') {
                    $operations[] = AlgoliaBatchOperation::delete($postId);
                    $removed[] = $postId;
                }

                continue;
            }

            $fingerprint = $record->fingerprint($indexName);
            if (get_post_meta($postId, self::FINGERPRINT_META, true) === $fingerprint) {
                continue;
            }

            $operations[] = AlgoliaBatchOperation::upsert($record);
            $fingerprints[$postId] = $fingerprint;
        }

        foreach (array_chunk($operations, self::BATCH_SIZE) as $chunk) {
            $this->client->batch($indexName, $chunk);
        }

        foreach ($fingerprints as $postId => $fingerprint) {
            update_post_meta($postId, self::FINGERPRINT_META, $fingerprint);
        }

        foreach ($removed as $postId) {
            if ($postId > 0) {
                delete_post_meta($postId, self::FINGERPRINT_META);
            }
        }

        if ($operations !== []) {
            Cache::flushGroup(CacheGroup::SiteSearch);
        }

        return new AlgoliaSyncResult(updated: count($fingerprints), removed: count($removed));
    }

    public function syncAll(): AlgoliaSyncResult
    {
        return $this->sync($this->postIds(array_values(get_post_stati())));
    }

    public function rebuild(): int
    {
        $indexName = $this->index->name();
        $temporaryName = $this->index->temporaryName();
        $records = [];

        foreach ($this->postIds([PostStatus::Publish->value]) as $postId) {
            $post = get_post($postId);
            $record = $post instanceof \WP_Post ? $this->records->fromPost($post) : null;
            if ($record !== null) {
                $records[$postId] = $record;
            }
        }

        try {
            $this->client->waitForTask($temporaryName, $this->client->deleteIndex($temporaryName));
        } catch (AlgoliaRequestFailed $exception) {
            if (!$exception->isNotFound()) {
                throw $exception;
            }
        }

        $this->client->waitForTask($temporaryName, $this->client->setSettings($temporaryName, AlgoliaIndexSettings::settings()));
        $this->client->waitForTask($temporaryName, $this->client->replaceSynonyms($temporaryName, AlgoliaIndexSettings::synonyms()));

        $operations = array_map(static fn (AlgoliaRecord $record): AlgoliaBatchOperation => AlgoliaBatchOperation::add($record), array_values($records));
        foreach (array_chunk($operations, self::BATCH_SIZE) as $chunk) {
            $this->client->waitForTask($temporaryName, $this->client->batch($temporaryName, $chunk));
        }

        $this->client->waitForTask($temporaryName, $this->client->moveIndex($temporaryName, $indexName));

        delete_post_meta_by_key(self::FINGERPRINT_META);
        foreach ($records as $postId => $record) {
            update_post_meta($postId, self::FINGERPRINT_META, $record->fingerprint($indexName));
        }

        Cache::flushGroup(CacheGroup::SiteSearch);

        return count($records);
    }

    /**
     * @param list<string> $statuses
     * @return list<int>
     */
    private function postIds(array $statuses): array
    {
        return array_values(array_map('intval', get_posts([
            'post_type' => SearchablePostTypes::all(),
            'post_status' => $statuses,
            'fields' => 'ids',
            'posts_per_page' => -1,
            'no_found_rows' => true,
            'suppress_filters' => true,
        ])));
    }
}
