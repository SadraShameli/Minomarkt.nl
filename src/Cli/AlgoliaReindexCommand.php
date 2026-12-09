<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Algolia\AlgoliaIndexer;

final class AlgoliaReindexCommand extends AlgoliaCommand
{
    protected string $name = 'mino algolia reindex';

    protected string $shortDesc = 'Bouw de Algolia-zoekindex volledig opnieuw op (instellingen, synoniemen en alle items) en wissel hem in één keer om.';

    protected function run(AlgoliaIndexer $indexer, string $indexName, array $assoc): void
    {
        \WP_CLI::success(sprintf('%s opnieuw opgebouwd met %d items.', $indexName, $indexer->rebuild()));
    }
}
