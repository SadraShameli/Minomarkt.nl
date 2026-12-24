<?php

declare(strict_types=1);

namespace App\Cli;

use App\Deployment\ContentUpgrade\ContentUpgrade;

final class ContentUpgradeCommand extends Command
{
    private const string DRY_RUN = 'dry-run';

    private const string AGAIN = 'again';

    protected string $name = 'mino content upgrade';

    protected string $shortDesc = 'Zet eenmalig in WordPress wat in de code stond: gekozen pagina\'s, instellingen van categorieën, foto\'s en teksten. Met --dry-run zie je alleen wat er gaat gebeuren. Met --again kijkt het ook naar stappen die al klaar zijn en vult alleen aan wat ontbreekt. De oude inhoud blijft als revisie bewaard.';

    public function handle(array $args, array $assoc): void
    {
        $isDryRun = isset($assoc[self::DRY_RUN]);
        $again = isset($assoc[self::AGAIN]);
        $changes = array_merge(...array_values($isDryRun ? ContentUpgrade::pending($again) : ContentUpgrade::run($again)));
        array_map(\WP_CLI::line(...), $changes);

        \WP_CLI::success(match (true) {
            $changes === [] => 'Alles staat er al; niets gewijzigd.',
            $isDryRun => sprintf('%d wijzigingen te doen; er is niets gewijzigd.', count($changes)),
            default => sprintf('%d wijzigingen gedaan.', count($changes)),
        });
    }
}
