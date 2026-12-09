<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Algolia\AlgoliaIndexer;

final class AlgoliaConfigureCommand extends AlgoliaCommand
{
    protected string $name = 'mino algolia configure';

    protected string $shortDesc = 'Zet de instellingen en synoniemen van de Algolia-zoekindex opnieuw, zonder de items te wijzigen.';

    protected function run(AlgoliaIndexer $indexer, string $indexName, array $assoc): void
    {
        $indexer->configure();
        \WP_CLI::success(sprintf('Instellingen en synoniemen van %s bijgewerkt.', $indexName));
    }
}
