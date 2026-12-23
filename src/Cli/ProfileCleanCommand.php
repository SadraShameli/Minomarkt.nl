<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\ProfileRun;
use App\Profiling\ProfileStore;
use App\Profiling\RunName;

final class ProfileCleanCommand extends Command
{
    protected string $name = 'mino profile clean';

    protected string $shortDesc = 'Verwijdert metingen ouder dan 14 dagen. Met een naam alleen die meting, met --all alles.';

    public function handle(array $args, array $assoc): void
    {
        $store = ProfileStore::fromEnvironment();
        $run = $args[0] ?? '';
        if ($run !== '' && !RunName::isValid($run)) {
            \WP_CLI::error('Deze naam is geen meting. Bekijk de namen met "wp mino profile status".');

            return;
        }

        if ($run === '' && !(bool) \WP_CLI\Utils\get_flag_value($assoc, 'all', false)) {
            \WP_CLI::success(sprintf('%d oude metingen verwijderd.', count($store->deleteOlderThan(time()))));

            return;
        }

        $names = $run !== '' ? [$run] : array_map(static fn (ProfileRun $found): string => $found->name, $store->runs());
        array_walk($names, $store->delete(...));
        \WP_CLI::success(sprintf('%d metingen verwijderd.', count($names)));
    }
}
