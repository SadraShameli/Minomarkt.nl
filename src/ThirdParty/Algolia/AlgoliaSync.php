<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Config\OptionsRepository;
use App\Search\SearchablePostTypes;
use App\Search\SearchableTaxonomies;

final class AlgoliaSync implements Bootable
{
    private const string OPTIONS_POST_ID = 'options';

    private const string NOTICE_KEY_PREFIX = 'algolia_rebuild_';

    private const int NOTICE_TTL_SECONDS = 5 * MINUTE_IN_SECONDS;

    /** @var array<int, true> */
    private array $queue = [];

    private ?string $credentialsBeforeSave = null;

    public function boot(): void
    {
        add_action('wp_after_insert_post', [$this, 'queuePost'], 10, 2);
        add_action('woocommerce_update_product', [$this, 'queuePostId']);
        add_action('trashed_post', [$this, 'queuePostId']);
        add_action('before_delete_post', [$this, 'queuePostId']);
        add_action('edited_term', [$this, 'queueTermPosts'], 10, 3);
        add_action('delete_term', [$this, 'queueDeletedTermPosts'], 10, 5);
        add_action('acf/save_post', [$this, 'rememberCredentials'], 5);
        add_action('acf/save_post', [$this, 'rebuildOnNewCredentials'], 20);
        add_action('admin_notices', [$this, 'renderRebuildNotice']);
        add_action('shutdown', [$this, 'flush']);
    }

    public function queuePost(int $postId, \WP_Post $post): void
    {
        if (in_array($post->post_type, SearchablePostTypes::all(), true)) {
            $this->queue[$postId] = true;
        }
    }

    public function queuePostId(int $postId): void
    {
        $post = get_post($postId);
        if ($post instanceof \WP_Post) {
            $this->queuePost($postId, $post);
        }
    }

    public function queueTermPosts(int $termId, int $termTaxonomyId, string $taxonomy): void
    {
        if (!in_array($taxonomy, SearchableTaxonomies::all(), true)) {
            return;
        }

        $objectIds = get_objects_in_term($termId, $taxonomy);
        if (is_array($objectIds)) {
            $this->queueAll(array_values(array_map('intval', $objectIds)));
        }
    }

    /**
     * @param list<int|string> $objectIds
     */
    public function queueDeletedTermPosts(int $termId, int $termTaxonomyId, string $taxonomy, mixed $deletedTerm, array $objectIds): void
    {
        if (in_array($taxonomy, SearchableTaxonomies::all(), true)) {
            $this->queueAll(array_map('intval', $objectIds));
        }
    }

    public function rememberCredentials(int|string $postId): void
    {
        if ($postId === self::OPTIONS_POST_ID) {
            $this->credentialsBeforeSave = (new OptionsRepository())->algolia()->fingerprint();
        }
    }

    public function rebuildOnNewCredentials(int|string $postId): void
    {
        if ($postId !== self::OPTIONS_POST_ID || $this->credentialsBeforeSave === null) {
            return;
        }

        $options = (new OptionsRepository())->algolia();
        if (!$options->canIndex() || $options->fingerprint() === $this->credentialsBeforeSave) {
            return;
        }

        try {
            $count = (new AlgoliaIndexer(AlgoliaClient::forIndexing($options)))->rebuild();
            $notice = new AlgoliaRebuildNotice(true, sprintf(__('De Algolia-zoekindex is opgebouwd met %d items.', 'minomarkt'), $count));
        } catch (AlgoliaRequestFailed $exception) {
            error_log('[Mino Algolia] Rebuild after saving the settings failed: ' . $exception->getMessage());
            $notice = new AlgoliaRebuildNotice(false, __('De Algolia-zoekindex kon niet worden opgebouwd. Controleer de sleutels; de site zoekt intussen met Relevanssi.', 'minomarkt'));
        }

        Cache::for(CacheGroup::FlashNotice, self::NOTICE_TTL_SECONDS)->set(self::noticeKey(), $notice);
    }

    public function renderRebuildNotice(): void
    {
        $store = Cache::for(CacheGroup::FlashNotice);
        $notice = $store->get(self::noticeKey());
        if (!$notice instanceof AlgoliaRebuildNotice) {
            return;
        }

        $store->delete(self::noticeKey());
        printf('<div class="notice %s is-dismissible"><p>%s</p></div>', esc_attr($notice->cssClass()), esc_html($notice->message));
    }

    public function flush(): void
    {
        if ($this->queue === []) {
            return;
        }

        $postIds = array_keys($this->queue);
        $this->queue = [];
        $options = OptionsRepository::instance()->algolia();
        if (!$options->canIndex()) {
            return;
        }

        try {
            (new AlgoliaIndexer(AlgoliaClient::forIndexing($options)))->sync($postIds);
        } catch (AlgoliaRequestFailed $exception) {
            error_log(sprintf('[Mino Algolia] Syncing posts %s failed: %s', implode(',', $postIds), $exception->getMessage()));
        }
    }

    /**
     * @param list<int> $postIds
     */
    private function queueAll(array $postIds): void
    {
        foreach ($postIds as $postId) {
            $this->queuePostId($postId);
        }
    }

    private static function noticeKey(): string
    {
        return self::NOTICE_KEY_PREFIX . get_current_user_id();
    }
}
