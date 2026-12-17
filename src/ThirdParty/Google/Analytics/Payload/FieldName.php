<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FieldName extends GooglePayload
{
    public function __construct(private string $name)
    {
    }

    public function jsonSerialize(): array
    {
        return ['name' => $this->name];
    }
}
