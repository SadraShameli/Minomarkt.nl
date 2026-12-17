<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Interaction\CallbackCode;
use App\Admin\Interaction\CallbackCodeIndex;

enum ScreenRoute implements CallbackCode
{
    case Home;

    case Today;

    case Open;

    case Search;

    case Stock;

    case Pickup;

    case PickupSelection;

    case PickupAffectedOrders;

    case PickupRescheduleSlots;

    case Stats;

    case Admin;

    case Help;

    case OrderCard;

    case More;

    case Notes;

    case Confirm;

    case Registration;

    case MorningReport;

    case EveningReport;

    case Customer;

    case Forms;

    case Coupons;

    case Print;

    case PointsStats;

    case Preorders;

    case Deposit;

    case Reviews;

    case Who;

    case AuditLog;

    case SystemHealth;

    case Analytics;

    public function code(): string
    {
        return match ($this) {
            self::Home => 'hm',
            self::Today => 'td',
            self::Open => 'op',
            self::Search => 'sr',
            self::Stock => 'st',
            self::Pickup => 'pk',
            self::PickupSelection => 'pu',
            self::PickupAffectedOrders => 'px',
            self::PickupRescheduleSlots => 'pt',
            self::Stats => 'ss',
            self::Admin => 'ad',
            self::Help => 'hp',
            self::OrderCard => 'oc',
            self::More => 'mo',
            self::Notes => 'nt',
            self::Confirm => 'cf',
            self::Registration => 'rg',
            self::MorningReport => 'mr',
            self::EveningReport => 'er',
            self::Customer => 'cu',
            self::Forms => 'fo',
            self::Coupons => 'co',
            self::Print => 'pq',
            self::PointsStats => 'lt',
            self::Preorders => 'pv',
            self::Deposit => 'dg',
            self::Reviews => 'rv',
            self::Who => 'wh',
            self::AuditLog => 'lg',
            self::SystemHealth => 'sy',
            self::Analytics => 'an',
        };
    }

    public static function fromCode(string $code): ?self
    {
        $route = CallbackCodeIndex::find(self::cases(), $code);

        return $route instanceof self ? $route : null;
    }
}
