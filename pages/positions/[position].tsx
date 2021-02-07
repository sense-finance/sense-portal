/** @jsx jsx */
import { jsx } from 'theme-ui';
import Head from 'next/head';
import { useRouter } from 'next/router';

import PrimaryLayout from '../../components/Layouts/Primary';

export default function Position() {
  const {
    query: { position },
  } = useRouter();

  return (
    <PrimaryLayout>
      <Head>
        <title>{position}</title>
      </Head>
      <div>
        <h1>{position}</h1>
      </div>
    </PrimaryLayout>
  );
}
