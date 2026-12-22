<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

interface MailReader
{
    public function read(string $message, string $subject): MailContent;
}
