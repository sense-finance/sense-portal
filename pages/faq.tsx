/** @jsxImportSource theme-ui */
import { Grid, Text, Flex } from "theme-ui";
import Head from "next/head";

import PrimaryLayout from "../components/Layouts/Primary";

const qas = [
  {
    question: "What is this site?",
    answer: (
      <p>
        This site is the first version of the Sense Portal, the primary web interface for the upcoming Sense
        Protocol.
      </p>
    ),
  },
  {
    question: "What is Sense?",
    answer: (
      <p>
        At{" "}
        <a target="_blank" href="https://sense.finance" rel="noreferrer" sx={{ variant: "links.primary" }}>
          Sense
        </a>
        , we&apos;re working hard to build new primitives for DeFi. We&apos;re currently developing the Sense
        Protocol, a <strong>decentralized fixed-income protocol</strong> on Ethereum, which allows users to
        manage risk through fixed rates and future yield trading on existing yield-bearing assets. Read more
        about how Sense works in our{" "}
        <a
          target="_blank"
          href="https://docs.sense.finance/litepaper/"
          rel="noreferrer"
          sx={{ variant: "links.primary" }}
        >
          Litepaper
        </a>
        .
      </p>
    ),
  },
  {
    question: "Is Sense Protocol live on mainnet?",
    answer: <p>No. It will launch in Q1 of this year.</p>,
  },
  {
    question: "What are yield-bearing assets?",
    answer: (
      <p>
        Yield-bearing assets are tokens that represent a share of a yield-generating activity, such as
        lending, staking, and protocol dividends. Each carries a unique, floating cash flow realized in
        real-time, commonly measured as an annual percentage yield (APY).
        <a
          target="_blank"
          href="https://medium.com/sensefinance/yield-in-the-defi-economy-3a83eb24ecba"
          rel="noreferrer"
          sx={{ variant: "links.primary" }}
        >
          Check out our blog post on this!
        </a>{" "}
      </p>
    ),
  },
  {
    question: "Where does the data come from?",
    answer: (
      <p>
        Each yield-bearing asset has a public, unique <strong>scale</strong> value, or{" "}
        <a
          target="_blank"
          href="https://docs.sense.finance/litepaper/#rate-accumulator"
          rel="noreferrer"
          sx={{ variant: "links.primary" }}
        >
          rate accumulator
        </a>
        .
      </p>
    ),
  },
  {
    question: "How is the data collected?",
    answer: (
      <p>
        We have a flexible rates crawler that scrapes historical{" "}
        <a
          target="_blank"
          href="https://docs.sense.finance/litepaper/#rate-accumulator"
          rel="noreferrer"
          sx={{ variant: "links.primary" }}
        >
          scale values
        </a>{" "}
        since token deployment.
      </p>
    ),
  },
  {
    question: "Will you add yield-bearing assets from other chains? L2?",
    answer: (
      <p>
        It depends on the tooling, but we&apos;re certainly exploring it. If there&apos;s one you&apos;d like
        to see, please suggest it in our{" "}
        <a
          target="_blank"
          href="https://discord.gg/krVGnQgSzG"
          rel="noreferrer"
          sx={{ variant: "links.primary" }}
        >
          discord
        </a>
        !
      </p>
    ),
  },
];

export default function FAQ(): JSX.Element {
  return (
    <PrimaryLayout>
      <Head>
        <title>FAQ</title>
      </Head>
      <Flex sx={{ width: "100%", justifyContent: "center" }}>
        <div sx={{ width: ["100%", "68.4rem"], px: [5, 5, 0] }}>
          <h1 sx={{ fontWeight: 300, fontFamily: "heading", mb: 5 }}>Frequently Asked Questions</h1>
          <Grid>
            {qas.map((qa, i) => (
              <Flex sx={{ flexDirection: "column", lineHeight: "1.2rem", mb: 3 }} key={i}>
                <Text as="h4" sx={{ fontSize: 4 }}>
                  {qa.question}
                </Text>
                <Text sx={{ lineHeight: 1.5 }}>{qa.answer}</Text>
              </Flex>
            ))}
          </Grid>
        </div>
      </Flex>
    </PrimaryLayout>
  );
}
