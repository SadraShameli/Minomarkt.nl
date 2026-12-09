<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

final class CredentialsPersistenceFailed extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct('Google customer credentials could not be saved.');
    }
}
