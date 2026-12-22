<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

enum MailPart: string
{
    case Text = 'text';
    case Heading = 'heading';
    case Subheading = 'subheading';
    case Link = 'link-text';
    case Button = 'button';
    case Rows = 'rows';
    case Items = 'items';
    case Branded = 'rich';

    public function template(): string
    {
        return 'emails/parts/' . $this->value . '.twig';
    }
}
