<?php

declare(strict_types=1);

namespace App\Cli;

use App\Cli\Schedule\Schedule;
use App\Cli\Schedule\ScheduledCommand;

final class CommandRegistry
{
    /** @var list<Command> */
    private array $commands = [];

    /** @var list<ScheduledCommand> */
    private array $scheduled = [];

    public function register(Command $command, ?Schedule $schedule = null): self
    {
        $this->commands[] = $command;
        if ($schedule !== null) {
            $this->scheduled[] = new ScheduledCommand($command, $schedule);
        }

        return $this;
    }

    /**
     * @return list<ScheduledCommand>
     */
    public function scheduled(): array
    {
        return $this->scheduled;
    }

    public function boot(): void
    {
        if (!defined('WP_CLI') || !\WP_CLI) {
            return;
        }

        foreach ($this->commands as $command) {
            $command->register();
        }
    }
}
