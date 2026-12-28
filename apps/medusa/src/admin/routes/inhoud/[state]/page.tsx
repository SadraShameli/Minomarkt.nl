import { useParams } from 'react-router-dom';

import { OpenContent } from '~/admin/components/access/open-content';

export default function ContentSignInPage() {
    const { state } = useParams();
    return <OpenContent state={state} />;
}
