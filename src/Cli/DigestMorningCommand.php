<?php

declare(strict_types=1);

namespace App\Cli;

use App\Cli\Schedule\ScheduleState;
use App\ThirdParty\Notifications\Chat\DailyDigest;

final class DigestMorningCommand extends Command
{
    public const COMMAND = 'mino digest morning';

    protected string $name = self::COMMAND;

    protected string $shortDesc = 'Send the morning digest to every chat platform now.';

    public function __construct(private readonly DailyDigest $digest)
    {
    }

    public function handle(array $args, array $assoc): void
    {
        if (!$this->digest->sendMorning()) {
            \WP_CLI::error('Morning digest: no chat received it.');

            return;
        }

        ScheduleState::markDelivery(self::COMMAND);
        \WP_CLI::success('Morning digest dispatched.');
    }
}
