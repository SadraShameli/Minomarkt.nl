<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\ScreenRoute;
use App\Admin\Screen\TodayTab;

final class OrdersListCommand extends ScreenCommand
{
    private const TODAY = 'today';

    private const PENDING = 'pending';

    private const TAB_FLAG = 'tab';

    protected string $name = 'mino orders';

    protected string $shortDesc = 'Toon bestellingen: "today [--tab=up|done|all]" of "pending", 8 per pagina met --page=N.';

    public function handle(array $args, array $assoc): void
    {
        $list = $args[0] ?? '';

        if ($list === self::TODAY) {
            $this->show(ScreenRoute::Today, TodayTab::fromArgument((string) \WP_CLI\Utils\get_flag_value($assoc, self::TAB_FLAG, ''))->value, $assoc);

            return;
        }

        if ($list === self::PENDING) {
            $this->show(ScreenRoute::Open, '', $assoc);

            return;
        }

        \WP_CLI::error(sprintf('Gebruik: wp %s %s|%s [--page=N]', $this->name, self::TODAY, self::PENDING));
    }
}
