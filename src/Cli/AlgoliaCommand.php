<?php

declare(strict_types=1);

namespace App\Cli;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Algolia\AlgoliaClient;
use App\ThirdParty\Algolia\AlgoliaIndex;
use App\ThirdParty\Algolia\AlgoliaIndexer;
use App\ThirdParty\Algolia\AlgoliaRequestFailed;

abstract class AlgoliaCommand extends Command
{
    /**
     * @param list<string>               $args
     * @param array<string, string|bool> $assoc
     */
    final public function handle(array $args, array $assoc): void
    {
        $options = OptionsRepository::instance()->algolia();
        if (!$options->canIndex()) {
            \WP_CLI::error('Algolia is niet ingesteld of uitgeschakeld. Vul de Application ID en Write API Key in onder Algemeen, Zoeken.');

            return;
        }

        try {
            $this->run(new AlgoliaIndexer(AlgoliaClient::forIndexing($options)), AlgoliaIndex::Content->name(), $assoc);
        } catch (AlgoliaRequestFailed $exception) {
            \WP_CLI::error($exception->getMessage());
        }
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    abstract protected function run(AlgoliaIndexer $indexer, string $indexName, array $assoc): void;
}
