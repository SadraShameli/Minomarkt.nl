<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Core\EnvironmentType;

final class CatalogCacheWarmer implements Bootable
{
    private const HOOK = 'mino_warm_catalog_cache';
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
        add_action('litespeed_purge', $this->afterPurge(...), PHP_INT_MAX);
        add_action('litespeed_purged_all_lscache', [$this, 'schedule'], PHP_INT_MAX, 0);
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
        $this->queue(0, self::DELAY_SECONDS);
    }

    public function warm(int $offset = 0): int
    {
        return $this->warmUrls(StorefrontUrls::publicPages(), $offset, self::BATCH_BUDGET_SECONDS, self::BATCH_LIMIT);
    }

    public function warmStorefront(): int
    {
        as_unschedule_all_actions(self::HOOK, [], self::GROUP);
        $urls = StorefrontUrls::publicPages();

        return $this->warmUrls($urls, 0, self::DEPLOY_BUDGET_SECONDS, count($urls));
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
    private function warmUrls(array $urls, int $offset, int $budgetSeconds, int $limit): int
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

        if ($index < count($urls)) {
            $this->queue($index, 1);
        }

        return $warmed;
    }
}
