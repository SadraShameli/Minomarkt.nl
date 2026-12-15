<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Core\EnvironmentType;

final class CatalogCacheWarmer implements Bootable
{
    private const HOOK = 'mino_warm_catalog_cache';
    private const string PRIORITY_HOOK = 'mino_warm_priority_cache';
    private const string SNAPSHOT = 'mino_warm_snapshot';
    private const string DEPLOYING = 'mino_warm_deploying';
    private const string RESTART = 'mino_warm_restart';
    private const GROUP = 'mino_catalog_cache';
    private const DELAY_SECONDS = 60;
    private const REQUEST_TIMEOUT_SECONDS = 4;
    private const BATCH_BUDGET_SECONDS = 15;
    private const BATCH_LIMIT = 16;
    private const DEPLOY_BUDGET_SECONDS = 480;
    private const GAP_MICROSECONDS = 250_000;

    private bool $scheduled = false;

    public function boot(): void
    {
        add_action(self::HOOK, function (int $offset = 0): void {
            $this->warm($offset);
        });
        add_action(self::PRIORITY_HOOK, [$this, 'warmPriority']);
        add_action('litespeed_purge', $this->afterPurge(...), PHP_INT_MAX);
        add_action('litespeed_purged_all_lscache', [$this, 'scheduleFull'], PHP_INT_MAX, 0);
        add_action('litespeed_purged_post', [$this, 'afterPostPurge']);
    }

    public function afterPurge(mixed $tag): void
    {
        if (is_string($tag) && EdgeCacheTag::tryFrom($tag) !== null) {
            $this->schedule();
        }
    }

    public function afterPostPurge(int $id): void
    {
        $type = get_post_type($id);
        if (is_string($type) && is_post_type_viewable($type)) {
            $this->schedule();
        }
    }

    public function schedule(): void
    {
        if ($this->scheduled || EnvironmentType::current() !== EnvironmentType::Production || !did_action('action_scheduler_init')) {
            return;
        }

        $this->scheduled = true;
        if (as_has_scheduled_action(self::HOOK, null, self::GROUP) || get_transient(self::DEPLOYING) || get_transient(self::PRIORITY_HOOK)) {
            return;
        }
        $id = as_schedule_single_action(time() + self::DELAY_SECONDS, self::PRIORITY_HOOK, [], self::GROUP, true);
        if (!$id && !as_has_scheduled_action(self::PRIORITY_HOOK, null, self::GROUP)) {
            error_log('[Mino catalog preload] Could not schedule priority pages.');
        }
    }

    public function warmPriority(): void
    {
        if (!as_has_scheduled_action(self::HOOK, null, self::GROUP)) {
            set_transient(self::PRIORITY_HOOK, 1, 10 * MINUTE_IN_SECONDS);
            $urls = StorefrontUrls::priorityPages();
            $this->warmUrls($urls, 0, self::BATCH_BUDGET_SECONDS, count($urls), false);
        }
    }

    public function scheduleFull(): void
    {
        if (EnvironmentType::current() !== EnvironmentType::Production || !did_action('action_scheduler_init')) {
            return;
        }

        if (get_transient(self::DEPLOYING) || as_has_scheduled_action(self::HOOK, null, self::GROUP)) {
            set_transient(self::RESTART, 1, HOUR_IN_SECONDS);

            return;
        }
        delete_transient(self::RESTART);
        $this->queue(0, self::DELAY_SECONDS);
    }

    public function warm(int $offset = 0): int
    {
        $snapshot = $offset > 0 ? get_transient(self::SNAPSHOT) : false;
        $urls = is_array($snapshot) ? StorefrontUrls::localUrls(array_values(array_filter($snapshot, 'is_string'))) : [];
        if ($urls === [] || $urls !== $snapshot || get_transient(self::RESTART)) {
            delete_transient(self::RESTART);
            $urls = StorefrontUrls::publicPages();
            $offset = 0;
        }

        return $this->warmUrls($urls, $offset, self::BATCH_BUDGET_SECONDS, self::BATCH_LIMIT);
    }

    public function warmStorefront(): int
    {
        set_transient(self::DEPLOYING, 1, self::DEPLOY_BUDGET_SECONDS + self::DELAY_SECONDS);
        as_unschedule_all_actions('', [], self::GROUP);
        delete_transient(self::RESTART);
        delete_transient(self::SNAPSHOT);
        try {
            $urls = StorefrontUrls::publicPages();

            return $this->warmUrls($urls, 0, self::DEPLOY_BUDGET_SECONDS, count($urls));
        } finally {
            delete_transient(self::DEPLOYING);
        }
    }

    private function queue(int $offset, int $delay): void
    {
        $args = $offset === 0 ? [] : [$offset];
        $id = as_schedule_single_action(time() + $delay, self::HOOK, $args, self::GROUP, true);
        if (!$id && !as_has_scheduled_action(self::HOOK, $args, self::GROUP)) {
            error_log(sprintf('[Mino catalog preload] Could not schedule batch at offset %d.', $offset));
        }
    }

    /** @param list<string> $urls */
    private function warmUrls(array $urls, int $offset, int $budgetSeconds, int $limit, bool $full = true): int
    {
        $deadline = microtime(true) + $budgetSeconds;
        $warmed = 0;
        $end = min(count($urls), $offset + $limit);
        for ($index = $offset; $index < $end; ++$index) {
            if ($index > $offset) {
                if (microtime(true) + self::REQUEST_TIMEOUT_SECONDS >= $deadline) {
                    break;
                }
                usleep(self::GAP_MICROSECONDS);
            }
            $url = $urls[$index];
            $response = wp_safe_remote_get($url, [
                'redirection' => 0,
                'timeout' => self::REQUEST_TIMEOUT_SECONDS,
                'headers' => ['Accept' => 'text/html'],
            ]);
            if (is_wp_error($response) || (int) wp_remote_retrieve_response_code($response) !== 200) {
                $reason = is_wp_error($response) ? $response->get_error_code() : (string) wp_remote_retrieve_response_code($response);
                error_log(sprintf('[Mino catalog preload] %s: %s', $url, $reason));
                continue;
            }

            ++$warmed;
        }

        if ($full && $index < count($urls)) {
            if ($offset === 0) {
                set_transient(self::SNAPSHOT, $urls, HOUR_IN_SECONDS);
            }
            $this->queue($index, 1);
        } elseif ($full) {
            delete_transient(self::SNAPSHOT);
            if (get_transient(self::RESTART)) {
                $this->queue(0, self::DELAY_SECONDS);
            }
        }

        return $warmed;
    }
}
