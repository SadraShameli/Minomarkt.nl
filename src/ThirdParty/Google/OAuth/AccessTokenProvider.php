<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

interface AccessTokenProvider
{
    public function token(): string;
}
