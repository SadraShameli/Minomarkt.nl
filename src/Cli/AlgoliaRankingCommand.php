<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Algolia\AlgoliaIndexer;
use App\ThirdParty\Algolia\AlgoliaSalesRanking;

final class AlgoliaRankingCommand extends AlgoliaCommand
{
    protected string $name = 'mino algolia ranking';

    protected string $shortDesc = 'Bereken de verkooprangorde van gerechten over de laatste 90 dagen en stuur gewijzigde items naar Algolia.';

    protected function run(AlgoliaIndexer $indexer, string $indexName, array $assoc): void
    {
        $changed = (new AlgoliaSalesRanking())->recalculate();
        $result = $indexer->sync($changed);

        \WP_CLI::success(sprintf('Verkooprangorde bijgewerkt voor %d gerechten; %d items naar %s gestuurd.', count($changed), $result->updated, $indexName));
    }
}
