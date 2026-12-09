<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

use App\Cli\Command;
use App\Cli\CommandRegistry;
use App\Cli\TableFormat;

final class ScheduleListCommand extends Command
{
    private const string TIME_FORMAT = 'Y-m-d H:i';

    private const string NEVER = 'nog nooit';

    private const string YES = 'ja';

    private const string NO = 'nee';

    protected string $name = 'mino schedule list';

    protected string $shortDesc = 'Toon alle geplande taken, hun schema, de laatste run en of ze nu aan de beurt zijn.';

    public function __construct(
        private readonly CommandRegistry $registry,
        private readonly ScheduleState $state = new ScheduleState(),
    ) {
    }

    public function handle(array $args, array $assoc): void
    {
        $format = TableFormat::fromAssoc($assoc);
        if ($format === null) {
            return;
        }

        $now = new \DateTimeImmutable('now', wp_timezone());
        $rows = array_map(function (ScheduledCommand $scheduled) use ($now): array {
            $command = $scheduled->command->name();
            $lastRun = $this->state->lastRun($command);

            return [
                'command' => $command,
                'schedule' => $scheduled->schedule->describe(),
                'last_run' => $lastRun?->format(self::TIME_FORMAT) ?? self::NEVER,
                'due_now' => $scheduled->schedule->isDue($now, $lastRun) ? self::YES : self::NO,
            ];
        }, $this->registry->scheduled());

        $format->print($rows, ['command', 'schedule', 'last_run', 'due_now']);
    }
}
