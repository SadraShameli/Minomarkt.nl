<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Http;

use App\Core\Http\HttpBodyFormat;

interface GoogleOperation
{
    public function label(): string;

    public function method(): string;

    public function bodyFormat(): HttpBodyFormat;
}
