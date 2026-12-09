<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Algolia\AlgoliaIndexer;

final class AlgoliaSyncCommand extends AlgoliaCommand
{
    private const string POST_FLAG = 'post';

    protected string $name = 'mino algolia sync';

    protected string $shortDesc = 'Stuur alleen gewijzigde items naar Algolia en verwijder items die niet meer zichtbaar zijn. --post=<id> synchroniseert één bericht.';

    protected function run(AlgoliaIndexer $indexer, string $indexName, array $assoc): void
    {
        $postId = (int) \WP_CLI\Utils\get_flag_value($assoc, self::POST_FLAG, 0);
        $result = $postId > 0 ? $indexer->sync([$postId]) : $indexer->syncAll();

        \WP_CLI::success(sprintf('%s gesynchroniseerd: %d bijgewerkt, %d verwijderd.', $indexName, $result->updated, $result->removed));
    }
}
