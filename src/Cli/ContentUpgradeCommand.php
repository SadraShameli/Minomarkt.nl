<?php

declare(strict_types=1);

namespace App\Cli;

use App\Deployment\ContentUpgrade\ContentUpgrade;

final class ContentUpgradeCommand extends Command
{
    private const string DRY_RUN = 'dry-run';

    private const string AGAIN = 'again';

    protected string $name = 'mino content upgrade';

    protected string $shortDesc = 'Zet eenmalig in WordPress wat in de code stond: gekozen pagina\'s, instellingen van categorieën, foto\'s en teksten. Met --dry-run zie je alleen wat er gaat gebeuren. Met --again kijkt het ook naar stappen die al klaar zijn en vult alleen aan wat ontbreekt. Alleen de oude tekst van pagina\'s en artikelen blijft als revisie bewaard. Van gerechten, pakketten, recensies, vragen, menu\'s, categorieën, foto\'s, instellingen en teksten voor zoekmachines niet: maak daarvoor eerst een back-up van de database.';

    public function handle(array $args, array $assoc): void
    {
        $isDryRun = isset($assoc[self::DRY_RUN]);
        $again = isset($assoc[self::AGAIN]);
        $report = $isDryRun ? ContentUpgrade::pending($again) : ContentUpgrade::run($again);
        array_map(\WP_CLI::line(...), $report->changes);
        array_map(\WP_CLI::warning(...), $report->skippedLines());

        \WP_CLI::success(match (true) {
            $report->changes === [] && $report->skipped !== [] => 'Niets gewijzigd; zie de overgeslagen onderdelen hierboven.',
            $report->changes === [] => 'Alles staat er al; niets gewijzigd.',
            $isDryRun => sprintf('%d wijzigingen te doen; er is niets gewijzigd.', count($report->changes)),
            default => sprintf('%d wijzigingen gedaan.', count($report->changes)),
        });
    }
}
