<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

final class GoogleAuthorizationFailed extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('De Google-verbinding ontbreekt, is verlopen of heeft onvoldoende rechten. Verbind Google opnieuw onder Algemeen, Google.');
    }
}
