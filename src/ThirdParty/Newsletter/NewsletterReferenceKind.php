<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

enum NewsletterReferenceKind: string
{
    case Entry = 'e';
    case Account = 'a';
}
