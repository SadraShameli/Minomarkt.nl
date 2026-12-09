<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Cache\CacheClearInput;
use App\Admin\Action\Cache\CacheClearOutcome;

final class CacheCommand extends AdminActionCommand
{
    protected string $name = 'mino cache clear';

    protected string $shortDesc = 'Clear theme, object, transient, page-cache plugin and host/CDN caches. Requires --confirm (or --dry-run).';

    public function handle(array $args, array $assoc): void
    {
        $result = $this->perform(AdminActionKey::CacheClear, new CacheClearInput(), $assoc);

        if ($result === null || !$result->outcome instanceof CacheClearOutcome) {
            return;
        }

        foreach ($result->outcome->cleared as $label) {
            \WP_CLI::log('Cleared: ' . $label);
        }
    }
}
