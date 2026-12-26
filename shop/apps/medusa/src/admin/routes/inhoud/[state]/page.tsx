import { useParams } from 'react-router-dom';

import { OpenContent } from '../../../components/access/open-content.tsx';

export default function ContentSignInPage() {
    const { state } = useParams();
    return <OpenContent state={state} />;
}
