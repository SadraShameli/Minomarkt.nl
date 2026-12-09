<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

final readonly class GoogleConnection
{
    /**
     * @param list<string> $scopes
     */
    public function __construct(
        #[\SensitiveParameter] public string $refreshToken,
        public array $scopes,
        public string $fingerprint,
    ) {
    }

    public function allows(GoogleScope $scope, string $fingerprint): bool
    {
        return $this->refreshToken !== '' && hash_equals($this->fingerprint, $fingerprint) && in_array($scope->value, $this->scopes, true);
    }
}
