<?php

declare(strict_types=1);

namespace App\Admin\Command;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Loyalty\LoyaltyAdjustAction;
use App\Admin\Action\Order\OrderNoteAddAction;
use App\Admin\Action\Pickup\PickupCloseAction;
use App\Admin\Action\Pickup\PickupRescheduleAction;
use App\Admin\Action\Print\PrintRequeueAction;
use App\Admin\Actor\AdminRole;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Screen\ScreenRoute;

final class CommandCatalog
{
    private const MAX_SUGGESTION_DISTANCE = 2;

    /** @var list<CommandDescriptor>|null */
    private static ?array $cache = null;

    /**
     * @return list<CommandDescriptor>
     */
    public static function all(): array
    {
        return self::$cache ??= self::build();
    }

    public static function find(string $name): ?CommandDescriptor
    {
        $normalized = strtolower(ltrim($name, '/'));

        foreach (self::all() as $descriptor) {
            if ($descriptor->answersTo($normalized)) {
                return $descriptor;
            }
        }

        return null;
    }

    public static function forKey(CommandKey $key): ?CommandDescriptor
    {
        foreach (self::all() as $descriptor) {
            if ($descriptor->key === $key) {
                return $descriptor;
            }
        }

        return null;
    }

    /**
     * @return list<CommandDescriptor>
     */
    public static function forRole(AdminRole $role): array
    {
        return array_values(array_filter(
            self::all(),
            static fn (CommandDescriptor $descriptor): bool => $role->atLeast($descriptor->minRole),
        ));
    }

    /**
     * @return array<string, list<CommandDescriptor>>
     */
    public static function grouped(AdminRole $role): array
    {
        $grouped = [];
        foreach (CommandSection::cases() as $section) {
            foreach (self::forRole($role) as $descriptor) {
                if ($descriptor->section === $section) {
                    $grouped[$section->label()][] = $descriptor;
                }
            }
        }

        return $grouped;
    }

    public static function suggest(string $name, AdminRole $role): ?CommandDescriptor
    {
        $normalized = strtolower(ltrim($name, '/'));
        if ($normalized === '') {
            return null;
        }

        $best = null;
        $bestDistance = self::MAX_SUGGESTION_DISTANCE + 1;
        foreach (self::forRole($role) as $descriptor) {
            foreach ([$descriptor->name, ...$descriptor->legacyAliases] as $candidate) {
                $distance = levenshtein($normalized, $candidate);
                if ($distance < $bestDistance) {
                    $best = $descriptor;
                    $bestDistance = $distance;
                }
            }
        }

        return $best;
    }

    /**
     * @return list<CommandDescriptor>
     */
    private static function build(): array
    {
        $optionalOrderNumber = self::orderNumber('nummer', required: false);
        $stockTerm = new CommandParameter('zoekterm', CommandParameterType::Text, true, [], 'Product of optie');

        return [
            new CommandDescriptor(CommandKey::Menu, 'menu', 'Open het hoofdmenu van de Mino-bot.', CommandSection::Other, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Home)),
            new CommandDescriptor(CommandKey::Today, 'vandaag', 'Bekijk de bestellingen die vandaag worden afgehaald.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Today), [], true, ['today']),
            new CommandDescriptor(CommandKey::Pending, 'open', 'Bekijk bestellingen die nog niet zijn afgehandeld.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Open), [], true, ['pending']),
            new CommandDescriptor(CommandKey::Order, 'bestelling', 'Kies een bestelling uit de lijst of open die met het bestelnummer.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::OrderCard), [$optionalOrderNumber], true, ['order']),
            new CommandDescriptor(CommandKey::Search, 'zoek', 'Bekijk recente bestellingen of zoek op nummer, naam, telefoonnummer of product.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Search), [
                new CommandParameter('zoekterm', CommandParameterType::Text, false, [], 'Nummer, naam, telefoon of product'),
            ]),
            new CommandDescriptor(CommandKey::Note, 'notitie', 'Voeg een interne notitie toe aan een bestelling.', CommandSection::Orders, AdminRole::Staff, CommandTarget::action(AdminActionKey::OrderNoteAdd), [
                self::orderNumber(OrderNoteAddAction::ORDER_PARAMETER),
                new CommandParameter(OrderNoteAddAction::TEXT_PARAMETER, CommandParameterType::Text, true, [], 'Notitie'),
            ], true, ['note']),
            new CommandDescriptor(CommandKey::Notes, 'notities', 'Kies een bestelling om de notities te lezen of stuur een bestelnummer mee.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Notes), [$optionalOrderNumber], true, ['notes']),
            new CommandDescriptor(CommandKey::PickupAll, 'opgehaald', 'Selecteer de bestellingen die je hebt meegegeven en bevestig je selectie.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::PickupSelection), [], true, ['pickupall']),
            new CommandDescriptor(CommandKey::Stock, 'voorraad', 'Bekijk welke producten en opties uitstaan op de website.', CommandSection::Stock, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Stock), [], true, ['uitverkocht']),
            new CommandDescriptor(CommandKey::StockOff, 'uit', 'Zoek een product of optie om het uit te zetten op de website.', CommandSection::Stock, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Stock), [$stockTerm]),
            new CommandDescriptor(CommandKey::StockOn, 'aan', 'Zoek een product of optie om het op de website weer aan te zetten.', CommandSection::Stock, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Stock), [
                new CommandParameter('zoekterm', CommandParameterType::Text, false, [], 'Product of optie; leeg toont alles wat uit staat'),
            ]),
            new CommandDescriptor(CommandKey::MorningReport, 'ochtend', 'Bekijk de planning van vandaag en wat uitstaat op de website.', CommandSection::Reports, AdminRole::Staff, CommandTarget::screen(ScreenRoute::MorningReport), [], true, ['dag']),
            new CommandDescriptor(CommandKey::EveningReport, 'avond', 'Bekijk de omzet en afhandeling van de bestellingen van vandaag.', CommandSection::Reports, AdminRole::Staff, CommandTarget::screen(ScreenRoute::EveningReport)),
            new CommandDescriptor(CommandKey::Stats, 'cijfers', 'Bekijk omzet en bestelcijfers over de beschikbare periodes.', CommandSection::Reports, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Stats), [], true, ['stats']),
            new CommandDescriptor(CommandKey::Analytics, 'analyse', 'Bekijk bestellingen, websitebezoek, Google zoeken en het bedrijfsprofiel per dag, week of maand.', CommandSection::Reports, AdminRole::Owner, CommandTarget::screen(ScreenRoute::Analytics), [], true, ['analytics']),
            new CommandDescriptor(CommandKey::Pickup, 'afhalen', 'Bekijk afhaaltijden, vrije plaatsen en geplande sluitingen.', CommandSection::Orders, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Pickup)),
            new CommandDescriptor(CommandKey::Admin, 'beheer', 'Open het beheermenu voor de eigenaar.', CommandSection::Admin, AdminRole::Owner, CommandTarget::screen(ScreenRoute::Admin)),
            new CommandDescriptor(CommandKey::PickupClose, 'sluiten', 'Sluit afhalen op een gekozen datum. Je kunt een reden invullen.', CommandSection::Admin, AdminRole::Owner, CommandTarget::action(AdminActionKey::PickupClose), [
                new CommandParameter(PickupCloseAction::DATE_PARAMETER, CommandParameterType::Date, true, [], 'vandaag, morgen of 2026-10-03'),
                new CommandParameter(PickupCloseAction::REASON_PARAMETER, CommandParameterType::Text, false, [], 'Reden (optioneel)'),
            ]),
            new CommandDescriptor(CommandKey::CacheClear, 'cache', 'Leeg de caches van de website na bevestiging.', CommandSection::Admin, AdminRole::Owner, CommandTarget::action(AdminActionKey::CacheClear)),
            new CommandDescriptor(CommandKey::WebhookResync, 'webhook', 'Vernieuw de botverbinding en de lijst met opdrachten.', CommandSection::Admin, AdminRole::Owner, CommandTarget::action(AdminActionKey::WebhookResync)),
            new CommandDescriptor(CommandKey::Customer, 'klant', 'Blader door klantaccounts of zoek een klant en bekijk het saldo van Mino Punten.', CommandSection::Admin, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Customer), [
                new CommandParameter('zoekterm', CommandParameterType::Text, false, [], 'Naam, e-mail of telefoon'),
            ]),
            new CommandDescriptor(CommandKey::Points, 'punten', 'Voeg Mino Punten toe aan een klant of trek punten af.', CommandSection::Admin, AdminRole::Owner, CommandTarget::action(AdminActionKey::LoyaltyAdjust), [
                new CommandParameter(LoyaltyAdjustAction::CUSTOMER_PARAMETER, CommandParameterType::Text, true, [], 'Klant-ID uit /klant of e-mailadres'),
                new CommandParameter(LoyaltyAdjustAction::POINTS_PARAMETER, CommandParameterType::Integer, false, [], 'Bijv. 50 of -20; leeg opent een formulier'),
                new CommandParameter(LoyaltyAdjustAction::REASON_PARAMETER, CommandParameterType::Text, false, [], 'Reden (ziet alleen het team)'),
            ]),
            new CommandDescriptor(CommandKey::Coupon, 'coupon', 'Bekijk recente kortingscodes of maak een nieuwe code aan.', CommandSection::Admin, AdminRole::Owner, CommandTarget::screen(ScreenRoute::Coupons), [], true, [], [
                new CommandSubcommand('lijst', 'Recente kortingscodes', CommandTarget::screen(ScreenRoute::Coupons)),
                new CommandSubcommand('nieuw', 'Nieuwe kortingscode aanmaken via een formulier', CommandTarget::action(AdminActionKey::CouponCreate)),
            ]),
            new CommandDescriptor(CommandKey::Reschedule, 'verzet', 'Verplaats het afhaalmoment van een bestelling naar een andere dag of tijd.', CommandSection::Admin, AdminRole::Owner, CommandTarget::action(AdminActionKey::PickupReschedule), [
                self::orderNumber(PickupRescheduleAction::ORDER_PARAMETER),
                new CommandParameter(PickupRescheduleAction::DATE_PARAMETER, CommandParameterType::Date, false, [], 'vandaag, morgen of 2026-10-03; leeg opent een formulier'),
                new CommandParameter(PickupRescheduleAction::TIME_PARAMETER, CommandParameterType::Text, false, [], 'Bijv. 17:30'),
            ], true, ['reschedule']),
            new CommandDescriptor(CommandKey::Printer, 'printer', 'Bekijk de wachtrij of stuur een bon opnieuw naar de printer.', CommandSection::Admin, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Print), [], true, [], [
                new CommandSubcommand('status', 'Bekijk de wachtrij, recent verzonden bonnen of één bestelling.', CommandTarget::screen(ScreenRoute::Print), [
                    new CommandParameter('nummer', CommandParameterType::Integer, false, [], 'Bestelnummer (optioneel)'),
                ]),
                new CommandSubcommand('opnieuw', 'Zet een bestelbon opnieuw in de wachtrij.', CommandTarget::action(AdminActionKey::PrintRequeue), [self::orderNumber(PrintRequeueAction::ORDER_PARAMETER)]),
            ]),
            new CommandDescriptor(CommandKey::Forms, 'formulieren', 'Lees inzendingen en wissel tussen inbox, spam en prullenbak.', CommandSection::Forms, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Forms), [
                new CommandParameter('dagen', CommandParameterType::Integer, false, [], 'Aantal dagen terug, 1 tot 90; 0 voor alle datums'),
            ]),
            new CommandDescriptor(CommandKey::Preorders, 'preorders', 'Bekijk per voorbestelproduct de afhaaldatum, besteldeadline en voorraad.', CommandSection::Stock, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Preorders)),
            new CommandDescriptor(CommandKey::Deposit, 'statiegeld', 'Bekijk statiegeld per product of filter op productcategorie.', CommandSection::Stock, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Deposit), [
                new CommandParameter('categorie', CommandParameterType::Text, false, [], 'Slug van een productcategorie, bijv. dranken'),
            ]),
            new CommandDescriptor(CommandKey::Reviews, 'reviews', 'Bekijk reviewverzoeken en beoordelingen die op controle wachten.', CommandSection::Reports, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Reviews)),
            new CommandDescriptor(CommandKey::PointsStats, 'puntenstats', 'Bekijk hoeveel punten klanten sparen, inwisselen en nog hebben.', CommandSection::Reports, AdminRole::Owner, CommandTarget::screen(ScreenRoute::PointsStats), [
                new CommandParameter('dagen', CommandParameterType::Integer, false, [], 'Aantal dagen terug, 1 tot 365'),
            ]),
            new CommandDescriptor(CommandKey::Who, 'wie', 'Bekijk wie toegang heeft tot de bot en welke rol iedereen heeft.', CommandSection::Admin, AdminRole::Owner, CommandTarget::screen(ScreenRoute::Who)),
            new CommandDescriptor(CommandKey::AuditLog, 'log', 'Bekijk recente beheeracties en filter eventueel op hun uitkomst.', CommandSection::Admin, AdminRole::Owner, CommandTarget::screen(ScreenRoute::AuditLog), [
                new CommandParameter('filter', CommandParameterType::Choice, false, array_map(static fn (AuditOutcome $outcome): string => $outcome->label(), AuditOutcome::cases()), 'Alleen deze uitkomst'),
            ]),
            new CommandDescriptor(CommandKey::Help, 'hulp', 'Bekijk welke opdrachten je kunt gebruiken en wat ze doen.', CommandSection::Other, AdminRole::Staff, CommandTarget::screen(ScreenRoute::Help), [], true, ['help']),
        ];
    }

    private static function orderNumber(string $name, bool $required = true): CommandParameter
    {
        return new CommandParameter($name, CommandParameterType::Integer, $required, [], 'Bestelnummer');
    }
}
