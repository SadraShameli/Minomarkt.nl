import { amountText } from '@minomarkt/shared/amounts';
import {
    CouponMoment,
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import { POINTS_DISCOUNT } from '@minomarkt/shared/shapes/cart';

export const NO_POINTS =
    'Je Mino Punten kunnen op dit moment niet worden ingewisseld.';
const ONLY_FIRST_ORDER =
    'De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.';

function codeText(code: string): string {
    return `Kortingscode "${code}"`;
}

function choicesText(count: number): string {
    return `${count} ${count === 1 ? 'keuze' : 'keuzes'}`;
}

function stockText(name: string, left: number): string {
    return left === 0
        ? `${name} is niet op voorraad.`
        : `Er is nog maar ${left}× ${name} op voorraad.`;
}

export function cartProblemText(problem: ShopProblem): string | null {
    switch (problem.code) {
        case ProblemCode.DishOff: {
            return `${problem.values.dish.name} is niet beschikbaar.`;
        }
        case ProblemCode.ChoiceOff: {
            return `Je keuze bij ${problem.values.group.name} is niet meer beschikbaar. Kies iets anders.`;
        }
        case ProblemCode.ChoiceRequired: {
            return `Maak nog een keuze bij ${problem.values.group.name}.`;
        }
        case ProblemCode.ChoiceTooFew: {
            return `Maak minstens ${choicesText(problem.values.minimum)} bij ${problem.values.group.name}.`;
        }
        case ProblemCode.ChoiceTooMany: {
            return `Je kunt hooguit ${choicesText(problem.values.maximum)} maken bij ${problem.values.group.name}.`;
        }
        case ProblemCode.NotEnoughStock: {
            return stockText(problem.values.item.name, problem.values.left);
        }
        case ProblemCode.HasYourAllergen: {
            const { allergens, choice, dish } = problem.values;
            const names = allergens.map(({ name }) => name).join(', ');
            return `${(choice ?? dish).name} bevat allergenen die je wilt vermijden: ${names}.`;
        }
        case ProblemCode.PackageIncomplete: {
            return `${problem.values.package.name} is niet beschikbaar.`;
        }
        case ProblemCode.DishGone: {
            return `${problem.values.dish.name} is niet meer beschikbaar.`;
        }
        case ProblemCode.LineGone: {
            return 'Dit gerecht zit niet meer in je winkelmandje.';
        }
        case ProblemCode.PackageGone: {
            return 'Dit pakket is niet meer beschikbaar.';
        }
        case ProblemCode.TooManyItems: {
            return `Maximaal ${problem.values.maximum} producten per bestelling. Elk gerecht in een pakket telt mee.`;
        }
        case ProblemCode.TooManyOfDish: {
            return `Maximaal ${problem.values.maximum}× ${problem.values.dish.name} per bestelling.`;
        }
        case ProblemCode.TooHeavy: {
            return `Maximaal ${problem.values.maximumKg} kg per bestelling.`;
        }
        case ProblemCode.TooManyAttempts: {
            return 'Te veel aanvragen. Probeer het later opnieuw.';
        }
        case ProblemCode.CouponUnknown: {
            return `${codeText(problem.values.code)} bestaat niet.`;
        }
        case ProblemCode.CouponExpired: {
            return `${codeText(problem.values.code)} is ${problem.values.moment === CouponMoment.Before ? 'niet geldig' : 'verlopen'}.`;
        }
        case ProblemCode.CouponMinimum: {
            return `${codeText(problem.values.code)} geldt vanaf ${amountText(problem.values.amountCents)}.`;
        }
        case ProblemCode.CouponMaximum: {
            return `${codeText(problem.values.code)} geldt tot en met ${amountText(problem.values.amountCents)}.`;
        }
        case ProblemCode.CouponUsed: {
            return `${codeText(problem.values.code)} is al zo vaak gebruikt als mag.`;
        }
        case ProblemCode.CouponStandsAlone: {
            return `${codeText(problem.values.code)} is al toegepast en werkt niet samen met een andere kortingscode.`;
        }
        case ProblemCode.CouponNotForThese: {
            return `${codeText(problem.values.code)} geldt niet voor de producten in je winkelmandje.`;
        }
        case ProblemCode.CouponNotForAll: {
            return `${codeText(problem.values.code)} geldt niet voor alle producten in je winkelmandje.`;
        }
        case ProblemCode.CouponNotOnOffer: {
            return `${codeText(problem.values.code)} geldt niet voor producten in de aanbieding.`;
        }
        case ProblemCode.CouponEmail: {
            return `Vul bij het afrekenen een geldig e-mailadres in om kortingscode "${problem.values.code}" te gebruiken.`;
        }
        case ProblemCode.CouponAlreadyAdded: {
            return `${codeText(problem.values.code)} is al toegepast.`;
        }
        case ProblemCode.PointsTooFew:
        case ProblemCode.PointsMinimum:
        case ProblemCode.PointsMaximum: {
            return NO_POINTS;
        }
        default: {
            return null;
        }
    }
}

export function shownCode(name: string): string {
    return name === POINTS_DISCOUNT ? name : name.toUpperCase();
}

function standsAloneText(gone: string, alone: string): string {
    if (gone === POINTS_DISCOUNT) {
        return `Je Mino Punten-korting is verwijderd: kortingscode "${alone}" werkt niet samen met Mino Punten.`;
    }
    const reason =
        gone.toUpperCase() === alone.toUpperCase()
            ? 'deze code'
            : `kortingscode "${alone}"`;
    return `${codeText(gone)} is uit je winkelmandje gehaald: ${reason} werkt niet samen met een andere kortingscode.`;
}

export function removedCouponText(code: string, problem: ShopProblem): string {
    if (problem.code === ProblemCode.CouponMinimum) {
        return `${codeText(code)} geldt vanaf ${amountText(problem.values.amountCents)} en is uit je bestelling gehaald.`;
    }
    if (problem.code === ProblemCode.CouponStandsAlone) {
        return standsAloneText(code, problem.values.code);
    }
    const gone = `${codeText(code)} is uit je winkelmandje gehaald`;
    const reason = cartProblemText(problem);
    return reason === null ? `${gone}.` : `${gone}: ${reason}`;
}

export function removedWelcomeText(problem: ShopProblem): string {
    switch (problem.code) {
        case ProblemCode.CouponMinimum: {
            return `Je welkomstkorting geldt vanaf ${amountText(problem.values.amountCents)}. Kom je daar weer boven, dan krijg je de korting vanzelf terug.`;
        }
        case ProblemCode.CouponUsed: {
            return ONLY_FIRST_ORDER;
        }
        case ProblemCode.CouponStandsAlone: {
            return `Je welkomstkorting is verwijderd: kortingscode "${problem.values.code}" werkt niet samen met een andere kortingscode.`;
        }
        default: {
            return 'Je welkomstkorting is verwijderd.';
        }
    }
}
