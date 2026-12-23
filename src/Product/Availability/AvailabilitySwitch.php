<?php

declare(strict_types=1);

namespace App\Product\Availability;

use App\Core\Bootable;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use Automattic\WooCommerce\Enums\ProductStockStatus;
use Automattic\WooCommerce\Enums\ProductType;

final class AvailabilitySwitch implements Bootable
{
    private const LOG_SOURCE = 'mino-availability';

    private const RESTORE_HOOK = 'mino_restore_availability';

    private const RETRY_AFTER_SECONDS = 60;

    /** @var list<string> */
    private const PRODUCT_MANUAL_META = ['_stock_status', '_manage_stock', '_backorders'];

    private ?string $writingKey = null;

    public function __construct(private readonly AvailabilityCatalog $catalog)
    {
    }

    public function boot(): void
    {
        add_action(self::RESTORE_HOOK, [$this, 'restore'], 10, 3);

        foreach (['added_post_meta', 'updated_post_meta', 'deleted_post_meta'] as $hook) {
            add_action($hook, [$this, 'invalidatePause'], 10, 3);
        }
    }

    /** @param int|list<int> $metaIds */
    public function invalidatePause(int|array $metaIds, int $postId, string $field): void
    {
        if (in_array($field, self::PRODUCT_MANUAL_META, true)) {
            $key = AvailabilityKind::Product->value . $postId;
        } elseif (preg_match('/^options_(\d+)_(?:available|label)$/D', $field, $matches) === 1) {
            $key = AvailabilityKind::Option->value . $postId . '-' . $matches[1];
        } else {
            return;
        }

        if ($key !== $this->writingKey) {
            AvailabilityPause::read($postId, $key)?->remove($postId, $key);
        }
    }

    public function set(AvailabilityTarget $target, bool $available, string $actor, bool $untilTomorrow = false): AvailabilityOutcome
    {
        $outcome = $this->locked($target->postId, $target->key(), function () use ($target, $available, $untilTomorrow): AvailabilityOutcome {
            $current = $this->catalog->find($target->kind, $target->postId, $target->row);
            if ($current === null || $current->version() !== $target->version()) {
                return AvailabilityOutcome::Stale;
            }

            if ($current->manualBlock !== null) {
                return $current->manualBlock;
            }

            $pause = AvailabilityPause::read($target->postId, $target->key());
            if ($untilTomorrow) {
                return $this->pause($current, $pause);
            }

            $result = $this->write($current, $available);
            if ($pause === null || !in_array($result, [AvailabilityOutcome::Changed, AvailabilityOutcome::Unchanged], true)) {
                return $result;
            }

            return $pause->remove($target->postId, $target->key()) ? AvailabilityOutcome::Changed : AvailabilityOutcome::Failed;
        });
        $this->log($target, $available, $actor, $outcome);

        return $outcome;
    }

    public function restore(int $postId, string $key, string $token): void
    {
        if ($postId <= 0 || !AvailabilityTarget::isKey($key)) {
            return;
        }

        $outcome = $this->locked($postId, $key, function () use ($postId, $key, $token): AvailabilityOutcome {
            $pause = AvailabilityPause::read($postId, $key);
            if ($pause === null || $pause->token !== $token) {
                return AvailabilityOutcome::Stale;
            }

            $now = time();
            if ($pause->expiresAt > $now) {
                return $this->schedule($pause->expiresAt, $postId, $key, $token)
                    ? AvailabilityOutcome::Unchanged
                    : AvailabilityOutcome::Failed;
            }

            $target = $this->catalog->findByKey($key);
            if ($target !== null && $target->postId === $postId && $target->version() === $pause->version && $target->manualBlock === null && !$target->available
                && AvailabilityPause::read($postId, $key)?->token === $token
            ) {
                $result = $this->write($target, true);
                $this->log($target, true, self::RESTORE_HOOK, $result);
                if ($result === AvailabilityOutcome::Failed) {
                    return $result;
                }
            }

            return $pause->remove($postId, $key) || AvailabilityPause::read($postId, $key) === null
                ? AvailabilityOutcome::Changed
                : AvailabilityOutcome::Failed;
        });

        if ($outcome === AvailabilityOutcome::Failed && !$this->schedule(time() + self::RETRY_AFTER_SECONDS, $postId, $key, $token)) {
            throw new AvailabilityRestoreFailed($key);
        }
    }

    private function pause(AvailabilityTarget $target, ?AvailabilityPause $previous): AvailabilityOutcome
    {
        if (!$target->available) {
            return AvailabilityOutcome::Unchanged;
        }

        $key = $target->key();
        if ($previous !== null && !$previous->remove($target->postId, $key)) {
            return AvailabilityOutcome::Failed;
        }

        $pause = AvailabilityPause::untilTomorrow($target, new \DateTimeImmutable('now', wp_timezone()));
        if (!$this->schedule($pause->expiresAt, $target->postId, $key, $pause->token) || !$pause->persist($target)) {
            return AvailabilityOutcome::Failed;
        }

        $result = $this->write($target, false);
        if ($result !== AvailabilityOutcome::Changed) {
            $pause->remove($target->postId, $key);
        }

        return $result;
    }

    private function schedule(int $timestamp, int $postId, string $key, string $token): bool
    {
        return as_schedule_single_action($timestamp, self::RESTORE_HOOK, [$postId, $key, $token], self::LOG_SOURCE) > 0;
    }

    /** @param \Closure(): AvailabilityOutcome $change */
    private function locked(int $postId, string $key, \Closure $change): AvailabilityOutcome
    {
        $scope = str_starts_with($key, AvailabilityKind::Product->value) ? DatabaseLockScope::OptionInventoryProduct : DatabaseLockScope::OptionInventoryGroup;

        return DatabaseLock::run($scope, (string) $postId, static function () use ($postId, $change): AvailabilityOutcome {
            clean_post_cache($postId);
            acf_get_store('values')->reset();

            return $change();
        }, static fn (): AvailabilityOutcome => AvailabilityOutcome::Failed);
    }

    private function write(AvailabilityTarget $target, bool $available): AvailabilityOutcome
    {
        if ($target->available === $available) {
            return AvailabilityOutcome::Unchanged;
        }

        $this->writingKey = $target->key();
        try {
            return match ($target->kind) {
                AvailabilityKind::Product => $this->setProduct($target, $available),
                AvailabilityKind::Option => $this->setOption($target, $available),
            };
        } finally {
            $this->writingKey = null;
        }
    }

    private function setProduct(AvailabilityTarget $target, bool $available): AvailabilityOutcome
    {
        if (\WC_Product_Factory::get_product_type($target->postId) !== ProductType::SIMPLE) {
            return AvailabilityOutcome::Unsupported;
        }

        $product = new \WC_Product_Simple($target->postId);
        if ($product->get_id() !== $target->postId || $product->get_status('edit') !== PostStatus::Publish->value) {
            return AvailabilityOutcome::Stale;
        }

        $blocked = AvailabilityTarget::productBlock($product);
        if ($blocked !== null) {
            return $blocked;
        }

        $status = $available ? ProductStockStatus::IN_STOCK : ProductStockStatus::OUT_OF_STOCK;
        if ($product->get_stock_status('edit') === $status) {
            return AvailabilityOutcome::Unchanged;
        }

        $product->set_stock_status($status);
        $product->save();

        return get_post_meta($target->postId, '_stock_status', true) === $status ? AvailabilityOutcome::Changed : AvailabilityOutcome::Failed;
    }

    private function setOption(AvailabilityTarget $target, bool $available): AvailabilityOutcome
    {
        $updated = update_sub_field(
            [AvailabilityCatalog::OPTIONS_FIELD, $target->row + (int) acf_get_setting('row_index_offset'), AvailabilityCatalog::AVAILABLE_FIELD],
            $available ? 1 : 0,
            $target->postId,
        );
        acf_flush_value_cache($target->postId, AvailabilityCatalog::OPTIONS_FIELD);

        if ($updated === false) {
            return AvailabilityOutcome::Failed;
        }

        Cache::flushGroup(CacheGroup::OptionGroups);
        EdgeCacheTag::purgeProductOptions();
        do_action('litespeed_purge_posttype', PostType::Product->value);

        return AvailabilityOutcome::Changed;
    }

    private function log(AvailabilityTarget $target, bool $available, string $actor, AvailabilityOutcome $outcome): void
    {
        $message = sprintf(
            '%s "%s" (%s) %s by %s: %s',
            $target->key(),
            $target->label,
            $target->context,
            $available ? 'on' : 'off',
            $actor,
            $outcome->value,
        );
        $context = ['source' => self::LOG_SOURCE];

        if ($outcome === AvailabilityOutcome::Changed) {
            wc_get_logger()->info($message, $context);

            return;
        }

        wc_get_logger()->notice($message, $context);
    }
}
