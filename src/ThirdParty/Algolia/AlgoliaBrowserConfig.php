<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Config\OptionsRepository;

final readonly class AlgoliaBrowserConfig
{
    private function __construct(
        public string $appId,
        public string $apiKey,
        public string $indexName,
    ) {
    }

    public static function current(): ?self
    {
        $options = OptionsRepository::instance()->algolia();
        if (!$options->canSearch()) {
            return null;
        }

        return new self($options->appId(), $options->searchApiKey(), AlgoliaIndex::Content->name());
    }
}
