<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

use App\Core\Http\HttpBodyFormat;
use App\ThirdParty\Google\Http\GoogleOperation;

enum OAuthOperation: string implements GoogleOperation
{
    case ExchangeCode = 'OAuth-toestemming opslaan';

    case RefreshToken = 'OAuth-token vernieuwen';

    public function label(): string
    {
        return $this->value;
    }

    public function method(): string
    {
        return 'POST';
    }

    public function url(): string
    {
        return 'https://oauth2.googleapis.com/token';
    }

    public function bodyFormat(): HttpBodyFormat
    {
        return HttpBodyFormat::Form;
    }

    public function grantType(): string
    {
        return match ($this) {
            self::ExchangeCode => 'authorization_code',
            self::RefreshToken => 'refresh_token',
        };
    }
}
