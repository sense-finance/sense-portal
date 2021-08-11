/** @jsxImportSource theme-ui */
import { jsx } from "theme-ui";
import Head from "next/head";

import PrimaryLayout from "../components/layouts/Primary";

export default function FAQ() {
  return (
    <PrimaryLayout>
      <Head>
        <title>FAQ</title>
      </Head>
      <div>
        <h1>FAQ</h1>
      </div>
    </PrimaryLayout>
  );
}
