<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\ScreenRoute;

final class ChatScreenCommand extends ScreenCommand
{
    /** @var list<ScreenRoute> */
    private const CLI_ROUTES = [
        ScreenRoute::Home,
        ScreenRoute::Today,
        ScreenRoute::Open,
        ScreenRoute::Search,
        ScreenRoute::Stock,
        ScreenRoute::Pickup,
        ScreenRoute::Stats,
        ScreenRoute::Admin,
        ScreenRoute::Help,
        ScreenRoute::OrderCard,
        ScreenRoute::Notes,
        ScreenRoute::MorningReport,
        ScreenRoute::EveningReport,
        ScreenRoute::Analytics,
        ScreenRoute::Preorders,
        ScreenRoute::Deposit,
        ScreenRoute::Reviews,
        ScreenRoute::PointsStats,
        ScreenRoute::Who,
        ScreenRoute::AuditLog,
    ];

    protected string $name = 'mino screen';

    protected string $shortDesc = 'Toon een chatscherm in de terminal, bijv. "stats w", "search jan", "stock", "pickup" of "ordercard 1652". Schermen met persoonsgegevens vereisen --user=<login>.';

    public function handle(array $args, array $assoc): void
    {
        $requested = strtolower($args[0] ?? '');
        foreach (self::CLI_ROUTES as $route) {
            if (strtolower($route->name) === $requested) {
                $this->show($route, implode(' ', array_slice($args, 1)), $assoc);

                return;
            }
        }

        \WP_CLI::error(sprintf(
            'Gebruik: wp %s <%s> [argument] [--page=N]',
            $this->name,
            implode('|', array_map(static fn (ScreenRoute $route): string => strtolower($route->name), self::CLI_ROUTES)),
        ));
    }
}
