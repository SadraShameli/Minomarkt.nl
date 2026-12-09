<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final class ScheduleStateUnavailable extends \RuntimeException
{
    public static function reading(string $command): self
    {
        return new self(sprintf('Cannot read authoritative scheduling state for %s.', $command));
    }

    public static function writing(string $command): self
    {
        return new self(sprintf('Cannot persist scheduling state for %s.', $command));
    }
}
