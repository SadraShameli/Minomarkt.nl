import { RequestedDays } from './requests.tsx';

const CHOICES = [7, 30, 90];
const START = 30;

export function SearchWords() {
    return (
        <RequestedDays choices={CHOICES} name="search-words" start={START} />
    );
}
