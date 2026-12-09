<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaSyncResult
{
    public function __construct(
        public int $updated,
        public int $removed,
    ) {
    }
}
