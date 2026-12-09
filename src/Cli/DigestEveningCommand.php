<?php

declare(strict_types=1);

namespace App\Cli;

use App\Cli\Schedule\ScheduleState;
use App\ThirdParty\Notifications\Chat\DailyDigest;

final class DigestEveningCommand extends Command
{
    public const COMMAND = 'mino digest evening';

    protected string $name = self::COMMAND;

    protected string $shortDesc = 'Send the evening digest to every chat platform now.';

    public function __construct(private readonly DailyDigest $digest)
    {
    }

    public function handle(array $args, array $assoc): void
    {
        if (!$this->digest->sendEvening()) {
            \WP_CLI::error('Evening digest: no chat received it.');

            return;
        }

        ScheduleState::markDelivery(self::COMMAND);
        \WP_CLI::success('Evening digest dispatched.');
    }
}
