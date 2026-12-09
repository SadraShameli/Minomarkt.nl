<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final class EmailSubmissionFailed extends \RuntimeException
{
    public function __construct(public readonly EmailSubmissionOutcome $outcome)
    {
        parent::__construct(sprintf('Email submission was not accepted: %s.', $outcome->label()));
    }
}
