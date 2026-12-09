<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\CustomerLookupScreen;
use App\Admin\Screen\ScreenRoute;

final class CustomerLookupCommand extends ScreenCommand
{
    private const ID_FLAG = 'id';

    protected string $name = 'mino customer lookup';

    protected string $shortDesc = 'Zoek een klant op naam, e-mail of telefoon ("jan", "0612345678"), of toon één klant met --id=<klant-ID>. Vereist --user=<login>; wordt gelogd.';

    public function handle(array $args, array $assoc): void
    {
        $id = trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::ID_FLAG, ''));
        if ($id !== '') {
            if (!ctype_digit($id)) {
                \WP_CLI::error('Gebruik een numeriek klant-ID, bijv. --id=123.');

                return;
            }

            $this->show(ScreenRoute::Customer, CustomerLookupScreen::profileArgument((int) $id), $assoc);

            return;
        }

        $query = trim(implode(' ', $args));
        if ($query === '') {
            \WP_CLI::error(sprintf('Gebruik: wp %s <zoekterm> [--page=N] of --id=<klant-ID>', $this->name));

            return;
        }

        $this->show(ScreenRoute::Customer, $query, $assoc);
    }
}
