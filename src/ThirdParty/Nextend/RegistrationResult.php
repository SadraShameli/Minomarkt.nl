<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

final readonly class RegistrationResult
{
    public function __construct(public \WP_Error|false $error = false)
    {
    }

    /** @return array{isExternalInsertUser: true, error: false|\WP_Error} */
    public function toArray(): array
    {
        return ['isExternalInsertUser' => true, 'error' => $this->error];
    }
}
