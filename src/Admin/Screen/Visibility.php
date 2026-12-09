<?php

declare(strict_types=1);

namespace App\Admin\Screen;

enum Visibility
{
    case Public;

    case InvokerOnly;

    case PrivateMessage;
}
