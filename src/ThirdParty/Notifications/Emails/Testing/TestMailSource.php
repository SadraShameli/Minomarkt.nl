<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

interface TestMailSource
{
    /**
     * @return list<TestMail>
     */
    public function mails(): array;
}
