<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

enum AlgoliaHostRole
{
    case Read;
    case Write;

    private const string READ_HOST_SUFFIX = '-dsn.algolia.net';

    private const string WRITE_HOST_SUFFIX = '.algolia.net';

    private const string FALLBACK_HOST_SUFFIX = '.algolianet.com';

    private const int FALLBACK_HOST_COUNT = 3;

    private const int READ_ATTEMPTS = 2;

    private const int READ_TIMEOUT_SECONDS = 2;

    private const int WRITE_TIMEOUT_SECONDS = 10;

    /**
     * @return list<string>
     */
    public function hosts(string $appId): array
    {
        $fallbacks = array_map(
            static fn (int $number): string => $appId . '-' . $number . self::FALLBACK_HOST_SUFFIX,
            range(1, self::FALLBACK_HOST_COUNT),
        );
        shuffle($fallbacks);

        $hosts = [$appId . ($this === self::Read ? self::READ_HOST_SUFFIX : self::WRITE_HOST_SUFFIX), ...$fallbacks];

        return $this === self::Read ? array_slice($hosts, 0, self::READ_ATTEMPTS) : $hosts;
    }

    public function timeoutSeconds(): int
    {
        return $this === self::Read ? self::READ_TIMEOUT_SECONDS : self::WRITE_TIMEOUT_SECONDS;
    }
}
