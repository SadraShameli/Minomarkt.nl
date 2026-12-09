<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

use App\Cli\Command;

final readonly class ScheduledCommand
{
    public function __construct(
        public Command $command,
        public Schedule $schedule,
    ) {
    }
}
