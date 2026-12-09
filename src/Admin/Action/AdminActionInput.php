<?php

declare(strict_types=1);

namespace App\Admin\Action;

interface AdminActionInput extends \JsonSerializable
{
    /**
     * @return array<string, scalar|list<scalar>|null>
     */
    public function jsonSerialize(): array;
}
