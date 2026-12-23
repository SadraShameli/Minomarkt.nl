<?php

declare(strict_types=1);

namespace App\Order;

use App\Admin\Actor\ActorChannel;
use App\Admin\Actor\ActorIdentity;
use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypePickupClosure;

final class PickupClosureRepository
{
    private const DATE_PATTERN = '/^\d{4}-\d{2}-\d{2}$/';

    /** @var array<string, PickupClosure>|null */
    private static ?array $cache = null;

    private static bool $readsStoredQuery = true;

    public static function clearCache(): void
    {
        self::$cache = null;
        self::$readsStoredQuery = false;
    }

    public function close(\DateTimeImmutable $date, string $reason, ActorIdentity $by): PickupClosure
    {
        $existing = $this->find($date);
        if ($existing !== null) {
            return $existing;
        }

        $day = $date->setTime(0, 0);
        $key = $day->format(PickupClosure::DATE_FORMAT);
        $postId = wp_insert_post([
            'post_type' => PostTypePickupClosure::$postTypeName,
            'post_status' => PostTypePickupClosure::POST_STATUS,
            'post_author' => 0,
            'post_name' => $key,
            'post_title' => trim(sprintf('%s · %s', $key, $reason), ' ·'),
        ], true);

        if ($postId instanceof \WP_Error) {
            throw new \RuntimeException(sprintf('Could not save the pickup closure for %s: %s', $key, $postId->get_error_message()));
        }

        if (get_post_field('post_name', $postId) !== $key) {
            wp_delete_post($postId, true);
            self::clearCache();

            return $this->find($day) ?? throw new \RuntimeException(sprintf('Pickup closure %s was claimed concurrently and could not be read back.', $key));
        }

        $saved = false;
        try {
            $saved = update_field(PostTypePickupClosure::FIELD_DATE, $key, $postId)
                && update_field(PostTypePickupClosure::FIELD_CLOSED_BY, $by->displayName, $postId)
                && update_field(PostTypePickupClosure::FIELD_CLOSED_BY_KEY, $by->key(), $postId)
                && update_field(PostTypePickupClosure::FIELD_CLOSED_AT, wp_date('Y-m-d H:i:s'), $postId)
                && ($reason === '' || update_field(PostTypePickupClosure::FIELD_REASON, $reason, $postId));
        } finally {
            if (!$saved) {
                wp_delete_post($postId, true);
            }
        }

        if (!$saved) {
            throw new \RuntimeException(sprintf('Could not save the fields of pickup closure %s.', $key));
        }

        self::clearCache();

        return new PickupClosure($postId, $day, $reason, $by->displayName);
    }

    public function isClosed(\DateTimeImmutable $date): bool
    {
        return $this->find($date) !== null;
    }

    public function find(\DateTimeImmutable $date): ?PickupClosure
    {
        return $this->all()[$date->format(PickupClosure::DATE_FORMAT)] ?? null;
    }

    public function botClosureFor(\DateTimeImmutable $date): ?PickupClosure
    {
        $closure = $this->find($date);
        $key = $closure !== null ? get_field(PostTypePickupClosure::FIELD_CLOSED_BY_KEY, $closure->postId) : null;

        return is_string($key) && str_starts_with($key, ActorChannel::Chat->value . ':') ? $closure : null;
    }

    public function reopen(\DateTimeImmutable $date, int $postId): bool
    {
        self::clearCache();
        $closure = $this->botClosureFor($date);
        if ($closure === null || $closure->postId !== $postId) {
            return false;
        }

        $archiveName = sprintf('%s-reopened-%d', $closure->dateKey(), $postId);
        $updated = wp_update_post([
            'ID' => $postId,
            'post_status' => PostStatus::Draft->value,
            'post_name' => $archiveName,
        ], true);
        if ($updated !== $postId || get_post_status($postId) !== PostStatus::Draft->value || get_post_field('post_name', $postId) !== $archiveName) {
            throw new \RuntimeException(sprintf('Could not archive pickup closure %d.', $postId));
        }

        self::clearCache();

        return true;
    }

    /**
     * @return list<PickupClosure>
     */
    public function upcoming(?\DateTimeImmutable $from = null, int $limit = 0): array
    {
        $floor = ($from ?? new \DateTimeImmutable('now', wp_timezone()))->format(PickupClosure::DATE_FORMAT);
        $upcoming = array_values(array_filter(
            $this->all(),
            static fn (PickupClosure $closure): bool => $closure->dateKey() >= $floor,
        ));

        return $limit > 0 ? array_slice($upcoming, 0, $limit) : $upcoming;
    }

    /**
     * @return list<\WC_Order>
     */
    public function bookedOrdersFor(\DateTimeImmutable $date): array
    {
        $key = $date->format(PickupClosure::DATE_FORMAT);

        return array_values(array_filter(
            OrderQuery::forSlotDay($date, OrderStatus::activeValues()),
            static fn (\WC_Order $order): bool => Order::from($order)->slotStart()?->format(PickupClosure::DATE_FORMAT) === $key,
        ));
    }

    /**
     * @return array<string, PickupClosure>
     */
    private function all(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }

        $posts = get_posts([
            'post_type' => PostTypePickupClosure::$postTypeName,
            'post_status' => PostTypePickupClosure::POST_STATUS,
            'posts_per_page' => -1,
            'orderby' => 'name',
            'order' => 'ASC',
            'no_found_rows' => true,
            'cache_results' => self::$readsStoredQuery,
        ]);

        $closures = [];
        $timezone = wp_timezone();
        foreach ($posts as $post) {
            if (!$post instanceof \WP_Post || preg_match(self::DATE_PATTERN, $post->post_name) !== 1 || isset($closures[$post->post_name])) {
                continue;
            }

            $date = \DateTimeImmutable::createFromFormat('!' . PickupClosure::DATE_FORMAT, $post->post_name, $timezone);
            if (!$date instanceof \DateTimeImmutable) {
                continue;
            }

            $closures[$post->post_name] = new PickupClosure(
                postId: $post->ID,
                date: $date,
                reason: trim((string) get_field(PostTypePickupClosure::FIELD_REASON, $post->ID)),
                closedBy: trim((string) get_field(PostTypePickupClosure::FIELD_CLOSED_BY, $post->ID)),
            );
        }

        ksort($closures);

        return self::$cache = $closures;
    }
}
