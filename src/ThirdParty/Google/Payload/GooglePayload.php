<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Payload;

abstract readonly class GooglePayload implements \JsonSerializable
{
    /**
     * @return array<string, scalar|self|list<self>|list<string>>
     */
    abstract public function jsonSerialize(): array;
}
