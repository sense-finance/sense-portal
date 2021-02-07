/** @jsx jsx */
import { Button, jsx } from 'theme-ui';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Stack } from 'raam';
import { GetStaticProps, GetStaticPaths } from 'next';

import { SupportedAssets } from '../../../lib/constants';
import { getAllPostIds, getPostData } from '../../../lib/posts';
import Date from '../../../components/Date';
import PrimaryLayout from '../../../components/Layouts/Primary';
import SidebarLayout from '../../../components/Layouts/Sidebar';

// function ZerosTable() {}

export default function Asset({
  postData,
}: {
  postData: {
    title: string;
    date: string;
    contentHtml: string;
  };
}) {
  const {
    query: { asset },
  } = useRouter();
  return (
    <PrimaryLayout>
      <Head>
        <title>Zeros {asset}</title>
      </Head>
      <SidebarLayout sidebar={<div>hello</div>}>
        <Stack>
          <h1>Zeros {asset}</h1>
        </Stack>
      </SidebarLayout>
    </PrimaryLayout>
  );
}

// export const getStaticPaths: GetStaticPaths = async () => {
//   const paths = getAllPostIds();

//   return {
//     paths,
//     fallback: false,
//   };
// };

// export const getStaticProps: GetStaticProps = async ({ params }) => {
//   const postData = await getPostData(params.id as string);

//   return {
//     props: {
//       postData,
//     },
//   };
// };
