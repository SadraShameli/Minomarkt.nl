<?php

declare(strict_types=1);

namespace App\Cli;

use App\Legal\LegalPage;
use App\Legal\LegalTexts;

final class LegalTextsCommand extends Command
{
    protected string $name = 'mino legal install';

    protected string $shortDesc = 'Zet de teksten van Cookiebeleid en Privacybeleid als gewone inhoud in de pagina. Doet niets als dat al is gebeurd; de oude inhoud blijft als revisie bewaard.';

    public function handle(array $args, array $assoc): void
    {
        $installed = LegalTexts::install();
        \WP_CLI::success($installed === []
            ? 'De teksten staan er al; niets gewijzigd.'
            : sprintf('Geplaatst: %s.', implode(', ', array_column($installed, 'value'))));
    }
}
