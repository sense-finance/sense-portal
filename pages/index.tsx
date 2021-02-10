/** @jsx jsx */
import { jsx } from 'theme-ui';

import { useRouter } from 'next/router';

import PrimaryLayout from '../components/Layouts/Primary';

export default function Home(): React.ReactNode {
  const router = useRouter();
  if (typeof window !== 'undefined') {
    router.push('/zeros');
  }

  return (
    <PrimaryLayout home>
      <div>hello</div>
    </PrimaryLayout>
  );
}
