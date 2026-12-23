<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\ProfileReport;
use App\Profiling\ProfileStore;
use App\Profiling\RunName;
use App\Profiling\SpeedscopeFile;

final class ProfileExportCommand extends ProfileRunCommand
{
    protected string $name = 'mino profile export';

    protected string $shortDesc = 'Schrijft een meting als vlamgrafiek voor speedscope naar de uitvoer: "export [<meting>] [--address=<deel>] > meting.speedscope.json".';

    public function handle(array $args, array $assoc): void
    {
        $store = ProfileStore::fromEnvironment();
        $report = $this->report($store, $args[0] ?? '', $assoc);
        $run = $args[0] ?? $store->runs()[0]->name ?? '';
        $stacks = [];
        foreach (array_keys($report->addresses()) as $address) {
            $stacks[$address] = ProfileReport::of(RunName::isValid($run) ? $store->read($run) : [], $address)->stacks();
        }
        $stacks = array_filter($stacks);
        if ($stacks === []) {
            \WP_CLI::error('Deze meting heeft alleen functies en geen paden, dus geen vlamgrafiek. Gebruik "wp mino profile report".');

            return;
        }

        fwrite(STDOUT, SpeedscopeFile::encode($stacks));
    }
}
