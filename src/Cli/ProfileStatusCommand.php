<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\EngineKey;
use App\Profiling\ProfileRun;
use App\Profiling\ProfileStore;
use App\Profiling\SessionStore;

final class ProfileStatusCommand extends Command
{
    private const array COLUMNS = ['run', 'files', 'size'];

    protected string $name = 'mino profile status';

    protected string $shortDesc = 'Toont of de snelheidsmeting loopt en welke metingen er zijn. --format=table|csv|json';

    public function handle(array $args, array $assoc): void
    {
        $format = TableFormat::fromAssoc($assoc);
        if ($format === null) {
            return;
        }

        $store = ProfileStore::fromEnvironment();
        if ($format->isHumanReadable()) {
            $session = (new SessionStore())->current();
            \WP_CLI::log(sprintf('Meetmodule: %s', EngineKey::available()->value ?? 'geen, er kan niet gemeten worden'));
            \WP_CLI::log($session === null ? 'Meting: uit' : sprintf('Meting: aan tot %s, %s%% van de aanvragen, soort %s, vanaf %d ms', (string) wp_date('d-m-Y H:i', $session->endsAt), $session->share, $session->kind->value ?? 'alles', $session->minimumMs));
            \WP_CLI::log(sprintf('Map: %s (%d van %d bestanden, %s van %s)', $store->directory, $store->usage()->files, $store->limits->files, $store->usage()->size(), (string) size_format($store->limits->bytes)));
        }

        $rows = array_map(static fn (ProfileRun $run): array => ['run' => $run->name, 'files' => $run->usage->files, 'size' => $run->usage->size()], $store->runs());
        if ($rows !== [] || !$format->isHumanReadable()) {
            $format->print($rows, self::COLUMNS);
        }
    }
}
