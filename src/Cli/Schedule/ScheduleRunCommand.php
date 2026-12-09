<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

use App\Cli\Command;
use App\Cli\CommandRegistry;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;

final class ScheduleRunCommand extends Command
{
    private const string LOG_TIME_FORMAT = 'Y-m-d H:i';

    protected string $name = 'mino schedule run';

    protected string $shortDesc = 'Draai alle geplande taken die nu aan de beurt zijn. Laat één cronjob dit elke minuut uitvoeren.';

    public function __construct(
        private readonly CommandRegistry $registry,
        private readonly ScheduleState $state = new ScheduleState(),
        private readonly ?\DateTimeImmutable $now = null,
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        $clock = $this->clock();
        $now = $clock->setTime((int) $clock->format('G'), (int) $clock->format('i'));

        foreach ($this->registry->scheduled() as $scheduled) {
            $command = $scheduled->command->name();
            if (!$scheduled->schedule->isDue($now, $this->state->lastRun($command))) {
                continue;
            }

            DatabaseLock::run(
                DatabaseLockScope::ScheduledCommand,
                $command,
                function () use ($scheduled, $command, $now): void {
                    if ($scheduled->schedule->isDue($now, $this->state->lastRun($command))) {
                        $this->execute($command, $now);
                    }
                },
                fn () => $this->log($now, $command, 'draait nog, deze beurt overgeslagen'),
            );
        }
    }

    private function execute(string $command, \DateTimeImmutable $now): void
    {
        $claim = $this->state->claim($command, $now);
        try {
            $result = CommandRunResult::fromRunCommand(\WP_CLI::runcommand($command, [
                'launch' => false,
                'exit_error' => false,
                'return' => 'all',
            ]));
        } catch (\Throwable $error) {
            $result = CommandRunResult::failed($error);
        }
        $this->state->complete($command, $claim, $result, $this->clock());

        $this->log($now, $command, $result->succeeded() ? 'klaar' : sprintf('mislukt (exitcode %d)', $result->exitCode));

        foreach ([$result->stdout, $result->stderr] as $output) {
            if (trim($output) !== '') {
                \WP_CLI::log(trim($output));
            }
        }
    }

    private function log(\DateTimeImmutable $now, string $command, string $message): void
    {
        \WP_CLI::log(sprintf('[%s] %s: %s', $now->format(self::LOG_TIME_FORMAT), $command, $message));
    }

    private function clock(): \DateTimeImmutable
    {
        return $this->now ?? new \DateTimeImmutable('now', wp_timezone());
    }
}
