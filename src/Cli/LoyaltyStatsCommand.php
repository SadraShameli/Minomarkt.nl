<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\PointsStatsScreen;
use App\Admin\Screen\ScreenRoute;

final class LoyaltyStatsCommand extends ScreenCommand
{
    private const DAYS_FLAG = 'days';

    protected string $name = 'mino loyalty stats';

    protected string $shortDesc = 'Mino Punten: gespaard, ingewisseld en vervallen per periode, openstaand saldo en hoogste saldi. [--days=30]. Alleen eigenaar; vereist --user=<login>; wordt gelogd.';

    public function handle(array $args, array $assoc): void
    {
        $days = (string) \WP_CLI\Utils\get_flag_value($assoc, self::DAYS_FLAG, (string) PointsStatsScreen::DEFAULT_DAYS);
        if (!ctype_digit($days) || (int) $days < 1) {
            \WP_CLI::error(sprintf('--days moet een getal van 1 tot %d zijn.', PointsStatsScreen::MAX_DAYS));

            return;
        }

        $this->show(ScreenRoute::PointsStats, (string) PointsStatsScreen::clampDays((int) $days), $assoc);
    }
}
