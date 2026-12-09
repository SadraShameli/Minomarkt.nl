<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Http;

final class GoogleRequestFailed extends \RuntimeException
{
    public function __construct(GoogleOperation $operation, public readonly int $status, bool $invalidResponse = false)
    {
        parent::__construct(sprintf(
            'Google: %s mislukt (%s). Controleer de API-activering, profielrechten en OAuth-toestemming.',
            $operation->label(),
            $invalidResponse ? 'ongeldig antwoord' : ($status > 0 ? 'HTTP ' . $status : 'verbindingsfout'),
        ));
    }
}
