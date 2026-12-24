<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\AddressTotals;
use App\Profiling\FunctionOrder;
use App\Profiling\FunctionTotals;
use App\Profiling\HotPath;
use App\Profiling\ProfileReport;
use App\Profiling\ProfileStore;

final class ProfileReportCommand extends ProfileRunCommand
{
    private const int DEFAULT_TOP = 15;

    private const array ADDRESS_COLUMNS = ['address', 'requests', 'median ms', 'slowest ms', 'cpu ms', 'queries', 'database ms', 'memory MB'];

    private const array FUNCTION_COLUMNS = ['function', 'own ms', 'total ms', 'calls'];

    private const array ADDRESS_CHANGE_COLUMNS = ['address', 'before ms', 'after ms', 'cpu before', 'cpu after', 'cpu %', 'queries before', 'queries after'];

    private const array FUNCTION_CHANGE_COLUMNS = ['function', 'own before', 'own after', 'change ms'];

    protected string $name = 'mino profile report';

    protected string $shortDesc = 'Toont de traagste adressen en functies van een meting: "report [<meting>] [--address=<deel>] [--top=15]". Vergelijkt met een eerdere meting met --compare=<meting>.';

    public function handle(array $args, array $assoc): void
    {
        $top = filter_var(\WP_CLI\Utils\get_flag_value($assoc, 'top', (string) self::DEFAULT_TOP), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if (!is_int($top)) {
            \WP_CLI::error('--top moet een getal boven 0 zijn.');
        }

        $store = ProfileStore::fromEnvironment();
        $report = $this->report($store, $args[0] ?? '', $assoc);
        $earlier = (string) \WP_CLI\Utils\get_flag_value($assoc, 'compare', '');
        if ($earlier !== '') {
            $this->compare($this->report($store, $earlier, $assoc), $report, $top);

            return;
        }

        \WP_CLI::log(sprintf('%d aanvragen gemeten', $report->count()));
        TableFormat::Table->print(array_map($this->addressRow(...), array_values($report->addresses())), self::ADDRESS_COLUMNS);
        foreach (FunctionOrder::cases() as $order) {
            if ($order === FunctionOrder::Calls && !$report->countsCalls()) {
                \WP_CLI::log('Aanroepen: Excimer neemt steekproeven en telt geen aanroepen. Gebruik daarvoor lokaal SPX.');

                continue;
            }
            \WP_CLI::log($order->title());
            TableFormat::Table->print(array_map($this->functionRow(...), array_slice(array_values($report->functions($order)), 0, $top)), self::FUNCTION_COLUMNS);
        }

        $steps = HotPath::of($report->stacks());
        if ($steps !== []) {
            \WP_CLI::log('Heetste pad');
        }
        foreach ($steps as $depth => $step) {
            \WP_CLI::log(sprintf('%5.1f%% %s%s', $step->share * 100, str_repeat(' ', $depth), $step->name));
        }
    }

    private function compare(ProfileReport $before, ProfileReport $after, int $top): void
    {
        $rows = [];
        $earlier = $before->addresses();
        foreach ($after->addresses() as $address => $now) {
            $then = $earlier[$address] ?? null;
            if ($then !== null) {
                $rows[] = [
                    'address' => $address,
                    'before ms' => $this->ms($then->medianMs),
                    'after ms' => $this->ms($now->medianMs),
                    'cpu before' => $this->ms($then->cpuMs),
                    'cpu after' => $this->ms($now->cpuMs),
                    'cpu %' => sprintf('%+.0f', $then->cpuMs > 0 ? 100 * ($now->cpuMs / $then->cpuMs - 1) : 0),
                    'queries before' => (string) $then->queries,
                    'queries after' => (string) $now->queries,
                ];
            }
        }
        TableFormat::Table->print($rows, self::ADDRESS_CHANGE_COLUMNS);

        $then = $before->functions(FunctionOrder::Own);
        $now = $after->functions(FunctionOrder::Own);
        $changes = [];
        foreach (array_keys($then + $now) as $name) {
            $changes[$name] = ($now[$name]->ownMs ?? 0.0) - ($then[$name]->ownMs ?? 0.0);
        }
        uasort($changes, static fn (float $a, float $b): int => abs($b) <=> abs($a));

        $rows = [];
        foreach (array_slice($changes, 0, $top, true) as $name => $change) {
            $rows[] = [
                'function' => (string) $name,
                'own before' => $this->ms($then[$name]->ownMs ?? 0.0),
                'own after' => $this->ms($now[$name]->ownMs ?? 0.0),
                'change ms' => sprintf('%+.2f', $change),
            ];
        }
        TableFormat::Table->print($rows, self::FUNCTION_CHANGE_COLUMNS);
    }

    /**
     * @return array<string, int|string>
     */
    private function addressRow(AddressTotals $address): array
    {
        return array_combine(self::ADDRESS_COLUMNS, [
            $address->address,
            $address->requests,
            $this->ms($address->medianMs),
            $this->ms($address->slowestMs),
            $this->ms($address->cpuMs),
            (string) $address->queries,
            $this->ms($address->databaseMs),
            $this->ms($address->memoryMb),
        ]);
    }

    /**
     * @return array<string, int|string>
     */
    private function functionRow(FunctionTotals $function): array
    {
        return array_combine(self::FUNCTION_COLUMNS, [
            $function->name,
            sprintf('%.2f', $function->ownMs),
            sprintf('%.2f', $function->totalMs),
            $function->calls !== null ? sprintf('%.1f', $function->calls) : '',
        ]);
    }

    private function ms(float $value): string
    {
        return sprintf('%.1f', $value);
    }
}
