<?php

declare(strict_types=1);

namespace App\Core;

final class RewriteRulesVersion implements Bootable
{
    private const string VERSION = '2026-10-27-knowledge-base-post-type';

    private const string OPTION = 'mino_rewrite_rules_version';

    public function boot(): void
    {
        add_action('init', [$this, 'flushWhenChanged'], PHP_INT_MAX);
    }

    public function flushWhenChanged(): void
    {
        if (get_option(self::OPTION) === self::VERSION) {
            return;
        }

        flush_rewrite_rules(false);
        update_option(self::OPTION, self::VERSION, false);
        error_log('[Mino Rewrite] Flushed rewrite rules for version ' . self::VERSION);
    }
}
