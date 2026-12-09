<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\ThirdParty\ACF\PostTypes\PostTypeLoyaltyEntry;

final class LoyaltyAccount
{
    public const LEGACY_LEDGER_META = 'mino_loyalty_ledger';

    private const MIGRATED_META = '_mino_loyalty_migrated';

    private const MIGRATED = 'yes';

    private const ERASED_META = '_mino_loyalty_erased';

    /** @var array<int, array<int, LoyaltyEntry>> */
    private static array $entriesCache = [];

    /**
     * @param array<int, LoyaltyEntry> $entries
     */
    public function __construct(private array $entries = [])
    {
    }

    public static function loadFor(int $userId): self
    {
        if ($userId <= 0) {
            return new self();
        }

        return new self(self::$entriesCache[$userId] ??= self::query($userId));
    }

    /**
     * @template T
     * @param \Closure(self): T $work
     * @return T
     */
    public static function withLock(int $userId, \Closure $work): mixed
    {
        if ($userId <= 0) {
            throw new \InvalidArgumentException(sprintf('Cannot lock the Mino Punten ledger of user %d.', $userId));
        }

        return DatabaseLock::run(
            DatabaseLockScope::LoyaltyCustomer,
            (string) $userId,
            static function () use ($userId, $work) {
                self::invalidateCache($userId);
                $account = self::loadFor($userId);
                $result = $work($account);
                $account->persistTo($userId);

                return $result;
            },
            static fn (): never => throw LoyaltyLockUnavailable::forCustomer($userId),
        );
    }

    public function persistTo(int $userId): void
    {
        if ($userId <= 0) {
            return;
        }

        $inserted = [];
        try {
            foreach ($this->entries as $index => $entry) {
                if ($entry->postId === null) {
                    $this->entries[$index] = self::insert($userId, $entry);
                    $inserted[$index] = $entry;
                }
            }
        } catch (\Throwable $e) {
            $this->rollBack($inserted, $userId, $e);
        } finally {
            unset(self::$entriesCache[$userId]);
        }
    }

    public static function forget(int $userId): bool
    {
        if ($userId <= 0) {
            return false;
        }

        $hasLegacyLedger = metadata_exists('user', $userId, self::LEGACY_LEDGER_META);
        if ($hasLegacyLedger && !self::hasMigratedLegacyLedger($userId)) {
            throw new \RuntimeException(sprintf(
                'User %d still has an unmigrated "%s" ledger. Resolve the legacy balance before erasing this account.',
                $userId,
                self::LEGACY_LEDGER_META,
            ));
        }

        $posts = get_posts([
            'post_type' => PostTypeLoyaltyEntry::$postTypeName,
            'author' => $userId,
            'post_status' => 'any',
            'posts_per_page' => -1,
            'no_found_rows' => true,
        ]);

        try {
            foreach ($posts as $post) {
                $entry = LoyaltyEntry::fromPost($post);
                $updated = wp_update_post([
                    'ID' => $post->ID,
                    'post_author' => 0,
                    'post_title' => $entry !== null ? self::title($entry, 0) : PostTypeLoyaltyEntry::$singularName,
                ], true);

                if ($updated instanceof \WP_Error) {
                    throw new \RuntimeException(sprintf(
                        'Could not anonymise Mino Punten entry %d of user %d: %s',
                        $post->ID,
                        $userId,
                        $updated->get_error_message(),
                    ));
                }
            }
        } finally {
            unset(self::$entriesCache[$userId]);
        }

        if ($hasLegacyLedger && !delete_user_meta($userId, self::LEGACY_LEDGER_META)) {
            throw new \RuntimeException(sprintf('Could not delete the "%s" user meta of user %d.', self::LEGACY_LEDGER_META, $userId));
        }

        delete_user_meta($userId, self::MIGRATED_META);
        update_user_meta($userId, self::ERASED_META, (string) time());

        return $hasLegacyLedger || $posts !== [];
    }

    public static function erasedAt(int $userId): ?int
    {
        $erasedAt = (int) get_user_meta($userId, self::ERASED_META, true);

        return $erasedAt > 0 ? $erasedAt : null;
    }

    public static function isErased(int $userId): bool
    {
        return self::erasedAt($userId) !== null;
    }

    public static function invalidateCache(int $userId): void
    {
        unset(self::$entriesCache[$userId]);
        wp_cache_set_posts_last_changed();
    }

    public static function hasMigratedLegacyLedger(int $userId): bool
    {
        return get_user_meta($userId, self::MIGRATED_META, true) === self::MIGRATED;
    }

    public function balance(): int
    {
        return max(0, $this->rawBalance());
    }

    public function rawBalance(): int
    {
        $sum = 0;
        foreach ($this->entries as $entry) {
            $sum += $entry->points;
        }

        return $sum;
    }

    public function netPointsForOrder(int $orderId, LedgerEntryType ...$types): int
    {
        $sum = 0;
        foreach ($this->entries as $entry) {
            if ($entry->orderId === $orderId && in_array($entry->type, $types, true)) {
                $sum += $entry->points;
            }
        }

        return $sum;
    }

    /**
     * @return array<int, LoyaltyEntry>
     */
    public function entries(): array
    {
        return $this->entries;
    }

    public function append(LoyaltyEntry $entry): void
    {
        $this->entries[] = $entry;
    }

    /**
     * @param array<int, LoyaltyEntry> $inserted
     */
    private function rollBack(array $inserted, int $userId, \Throwable $cause): never
    {
        $stranded = [];
        foreach ($inserted as $index => $original) {
            $postId = $this->entries[$index]->postId;
            if ($postId !== null && !wp_delete_post($postId, true)) {
                $stranded[] = $postId;
                continue;
            }
            $this->entries[$index] = $original;
        }

        if ($stranded === []) {
            throw $cause;
        }

        throw new \RuntimeException(sprintf(
            'Could not roll back Mino Punten entries %s of user %d after a failed write: %s',
            implode(', ', $stranded),
            $userId,
            $cause->getMessage(),
        ), 0, $cause);
    }

    /**
     * @return array<int, LoyaltyEntry>
     */
    private static function query(int $userId): array
    {
        $posts = get_posts([
            'post_type' => PostTypeLoyaltyEntry::$postTypeName,
            'author' => $userId,
            'post_status' => PostTypeLoyaltyEntry::POST_STATUS,
            'posts_per_page' => -1,
            'orderby' => ['date' => 'ASC', 'ID' => 'ASC'],
            'no_found_rows' => true,
        ]);

        $entries = [];
        foreach ($posts as $post) {
            $entry = LoyaltyEntry::fromPost($post);
            if ($entry !== null) {
                $entries[] = $entry;
            }
        }

        return $entries;
    }

    private static function insert(int $userId, LoyaltyEntry $entry): LoyaltyEntry
    {
        $postId = wp_insert_post([
            'post_type' => PostTypeLoyaltyEntry::$postTypeName,
            'post_status' => PostTypeLoyaltyEntry::POST_STATUS,
            'post_author' => $userId,
            'post_date' => $entry->date,
            'post_date_gmt' => get_gmt_from_date($entry->date),
            'post_name' => wp_generate_uuid4(),
            'post_title' => self::title($entry, $userId),
        ], true);

        if ($postId instanceof \WP_Error) {
            throw new \RuntimeException(sprintf(
                'Could not save a Mino Punten entry for user %d: %s',
                $userId,
                $postId->get_error_message(),
            ));
        }

        $saved = false;
        try {
            $saved = update_field(PostTypeLoyaltyEntry::FIELD_TYPE, $entry->type->value, $postId)
                && update_field(PostTypeLoyaltyEntry::FIELD_POINTS, $entry->points, $postId)
                && update_field(PostTypeLoyaltyEntry::FIELD_ORDER_ID, $entry->orderId, $postId)
                && update_field(PostTypeLoyaltyEntry::FIELD_EXPIRES_AT, $entry->expiresAt ?? '', $postId);
        } finally {
            if (!$saved) {
                wp_delete_post($postId, true);
            }
        }

        if (!$saved) {
            throw new \RuntimeException(sprintf('Could not save the fields of Mino Punten entry %d for user %d.', $postId, $userId));
        }

        return new LoyaltyEntry(
            type: $entry->type,
            points: $entry->points,
            orderId: $entry->orderId,
            date: $entry->date,
            expiresAt: $entry->expiresAt,
            postId: $postId,
        );
    }

    public static function title(LoyaltyEntry $entry, int $userId): string
    {
        $title = sprintf('%s · %d', $entry->type->label(), $entry->points);

        return $userId > 0 ? sprintf('%s · #%d', $title, $userId) : $title;
    }
}
