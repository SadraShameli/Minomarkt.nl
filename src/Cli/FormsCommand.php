<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Screen\FormsScreen;
use App\Admin\Screen\ScreenRoute;
use App\ThirdParty\GravityForms\FormEntryQuery;

final class FormsCommand extends ScreenCommand
{
    private const RECENT = 'recent';

    private const DAYS_FLAG = 'days';

    private const ENTRY_FLAG = 'entry';

    protected string $name = 'mino forms';

    protected string $shortDesc = 'Formulierinzendingen: "recent [--days=7]" of één inzending met --entry=<ID>. Vereist --user=<login>; wordt gelogd.';

    public function handle(array $args, array $assoc): void
    {
        $entry = trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::ENTRY_FLAG, ''));
        if ($entry !== '') {
            if (!ctype_digit($entry)) {
                \WP_CLI::error('Gebruik een numeriek inzending-ID, bijv. --entry=42.');

                return;
            }

            $this->show(ScreenRoute::Forms, FormsScreen::entryArgument((int) $entry), $assoc);

            return;
        }

        if (($args[0] ?? self::RECENT) !== self::RECENT) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s [--days=7] [--page=N] of --entry=<ID>', $this->name, self::RECENT));

            return;
        }

        $days = (string) \WP_CLI\Utils\get_flag_value($assoc, self::DAYS_FLAG, (string) FormEntryQuery::DEFAULT_DAYS);
        if (!ctype_digit($days)) {
            \WP_CLI::error(sprintf('--days moet een getal van 0 tot %d zijn; 0 toont alle datums.', FormEntryQuery::MAX_DAYS));

            return;
        }

        $this->show(ScreenRoute::Forms, (string) FormEntryQuery::clampDays((int) $days), $assoc);
    }
}
