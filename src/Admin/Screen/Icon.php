<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\OrderStatus;

enum Icon: string
{
    case Received = 'received';

    case Preparing = 'preparing';

    case Ready = 'ready';

    case PickedUp = 'picked_up';

    case NoShow = 'no_show';

    case Cancelled = 'cancelled';

    case Time = 'time';

    case Delay = 'delay';

    case Money = 'money';

    case Note = 'note';

    case Notes = 'notes';

    case Warning = 'warning';

    case On = 'on';

    case Off = 'off';

    case Locked = 'locked';

    case Search = 'search';

    case Stats = 'stats';

    case Settings = 'settings';

    case Home = 'home';

    case More = 'more';

    case Link = 'link';

    case Copy = 'copy';

    case Today = 'today';

    case Open = 'open';

    case Busy = 'busy';

    case Help = 'help';

    case Refresh = 'refresh';

    case Close = 'close';

    case Empty = 'empty';

    case Morning = 'morning';

    case Evening = 'evening';

    case Cache = 'cache';

    case Bot = 'bot';

    case Calendar = 'calendar';

    case Customer = 'customer';

    case Cart = 'cart';

    case Form = 'form';

    case Coupon = 'coupon';

    case Printer = 'printer';

    case Points = 'points';

    case Add = 'add';

    case Success = 'success';

    case People = 'people';

    case Log = 'log';

    case Deposit = 'deposit';

    case Preorder = 'preorder';

    case Review = 'review';

    case Phone = 'phone';

    public function glyph(): string
    {
        return match ($this) {
            self::Received => '📥',
            self::Preparing => '👨‍🍳',
            self::Ready => '🛍️',
            self::PickedUp => '✅',
            self::NoShow => '🚫',
            self::Cancelled => '✖️',
            self::Time => '🕐',
            self::Delay => '⏱️',
            self::Money => '💶',
            self::Note => '💬',
            self::Notes => '🗒️',
            self::Warning => '⚠️',
            self::On => '🟢',
            self::Off => '⚪',
            self::Locked => '🔒',
            self::Search => '🔎',
            self::Stats => '📊',
            self::Settings => '⚙️',
            self::Home => '🏠',
            self::More => '⋯',
            self::Link => '🔗',
            self::Copy => '📋',
            self::Today => '📋',
            self::Open => '⏳',
            self::Busy => '⏰',
            self::Help => '❔',
            self::Refresh => '🔄',
            self::Close => '✖️',
            self::Empty => '📭',
            self::Morning => '🌅',
            self::Evening => '🌙',
            self::Cache => '🧹',
            self::Bot => '🤖',
            self::Calendar => '📅',
            self::Customer => '👤',
            self::Cart => '🛒',
            self::Form => '📝',
            self::Coupon => '🏷️',
            self::Printer => '🖨️',
            self::Points => '⭐',
            self::Add => '➕',
            self::Success => '✅',
            self::People => '👥',
            self::Log => '📜',
            self::Deposit => '♻️',
            self::Preorder => '⏳',
            self::Review => '🌟',
            self::Phone => '📞',
        };
    }

    public function label(string $text): string
    {
        return $this->glyph() . ' ' . $text;
    }

    public static function forStatus(?OrderStatus $status): self
    {
        return match ($status) {
            OrderStatus::RECEIVED => self::Received,
            OrderStatus::PREPARING => self::Preparing,
            OrderStatus::READY_PICKUP => self::Ready,
            OrderStatus::PICKED_UP, OrderStatus::COMPLETED => self::PickedUp,
            OrderStatus::NO_SHOW => self::NoShow,
            OrderStatus::CANCELLED, null => self::Cancelled,
        };
    }
}
