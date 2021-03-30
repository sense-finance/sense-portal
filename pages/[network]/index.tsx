import { useRouter } from 'next/router';

import { DEFAULT_NETWORK } from '../../lib/constants';

export default function Home(): React.ReactNode {
  const router = useRouter();
  if (typeof window !== 'undefined') {
    router.replace(`/${DEFAULT_NETWORK}/dashboard`);
  }

  return null;
}
