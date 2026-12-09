<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final class SignupStorageUnavailable extends \RuntimeException
{
    public function __construct(int $entryId = 0)
    {
        parent::__construct(sprintf('Newsletter signup state could not be read or saved for entry %d.', $entryId));
    }
}
