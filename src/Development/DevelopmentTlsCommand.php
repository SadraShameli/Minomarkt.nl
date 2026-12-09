<?php

declare(strict_types=1);

namespace App\Development;

enum DevelopmentTlsCommand: string
{
    case Key = 'key';
    case Certificate = 'certificate';
    case Fingerprint = 'fingerprint';
}
