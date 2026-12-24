<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\ProfileReport;
use App\Profiling\ProfileStore;
use App\Profiling\RunName;

abstract class ProfileRunCommand extends Command
{
    /**
     * @param array<string, string|bool> $assoc
     */
    protected function report(ProfileStore $store, string $run, array $assoc): ProfileReport
    {
        $name = $run !== '' ? $run : $store->runs()[0]->name ?? '';
        $report = ProfileReport::of(RunName::isValid($name) ? $store->read($name) : [], (string) \WP_CLI\Utils\get_flag_value($assoc, 'address', ''));
        if ($report->count() === 0) {
            \WP_CLI::error(sprintf('Geen metingen gevonden%s. Bekijk de namen met "wp mino profile status".', $name !== '' ? ' in ' . $name : ''));
        }

        return $report;
    }
}
