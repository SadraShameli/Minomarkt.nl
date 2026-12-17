<?php

declare(strict_types=1);

namespace App\Admin\Command;

enum CommandKey: string
{
    case Menu = 'menu';

    case Today = 'today';

    case Pending = 'pending';

    case Order = 'order';

    case Search = 'search';

    case Note = 'note';

    case Notes = 'notes';

    case PickupAll = 'pickup_all';

    case Stock = 'stock';

    case StockOff = 'stock_off';

    case StockOn = 'stock_on';

    case MorningReport = 'morning_report';

    case EveningReport = 'evening_report';

    case Stats = 'stats';

    case Analytics = 'analytics';

    case Pickup = 'pickup';

    case Admin = 'admin';

    case PickupClose = 'pickup_close';

    case CacheClear = 'cache_clear';

    case WebhookResync = 'webhook_resync';

    case Customer = 'customer';

    case Points = 'points';

    case Coupon = 'coupon';

    case Printer = 'printer';

    case Reschedule = 'reschedule';

    case Forms = 'forms';

    case PointsStats = 'points_stats';

    case Preorders = 'preorders';

    case Deposit = 'deposit';

    case Reviews = 'reviews';

    case Who = 'who';

    case AuditLog = 'audit_log';

    case Help = 'help';
}
