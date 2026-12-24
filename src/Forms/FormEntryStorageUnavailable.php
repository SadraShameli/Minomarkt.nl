<?php

declare(strict_types=1);

namespace App\Forms;

final class FormEntryStorageUnavailable extends \RuntimeException
{
    public function __construct(string $reason = 'storage')
    {
        parent::__construct('Form entries are unavailable: ' . $reason);
    }
}
