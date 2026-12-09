<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

final class MenuValidationFailed extends \RuntimeException
{
    public function __construct(string $reason)
    {
        parent::__construct('Google-menukaart niet gesynchroniseerd: ' . $reason);
    }
}
