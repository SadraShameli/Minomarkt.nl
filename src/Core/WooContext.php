<?php

declare(strict_types=1);

namespace App\Core;

final class WooContext
{
    public static function cart(): ?\WC_Cart
    {
        if (!function_exists('WC')) {
            return null;
        }

        $cart = WC()->cart;

        return $cart instanceof \WC_Cart ? $cart : null;
    }

    public static function customer(): ?\WC_Customer
    {
        if (!function_exists('WC')) {
            return null;
        }

        $customer = WC()->customer;

        return $customer instanceof \WC_Customer ? $customer : null;
    }

    public static function session(): ?\WC_Session
    {
        if (!function_exists('WC')) {
            return null;
        }

        $session = WC()->session;

        return $session instanceof \WC_Session ? $session : null;
    }

    public static function mailer(): ?\WC_Emails
    {
        if (!function_exists('WC')) {
            return null;
        }

        $mailer = WC()->mailer();

        return $mailer instanceof \WC_Emails ? $mailer : null;
    }

    public static function isAvailable(): bool
    {
        return function_exists('WC');
    }
}
