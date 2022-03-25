/** @jsxImportSource theme-ui */
import { Flex, Image } from "theme-ui";
import Link from "next/link";

import Icon from "@/components/Icon";

export default function Custom404(): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center", flexDirection: "column", p: 8 }}>
      <Link href="/">
        <Icon name="logoWithText" sx={{ width: "18.0rem", height: "100%", cursor: "pointer", mb: 3 }} />
      </Link>

      <h1>404 - Page Not Found</h1>

      <Image src="/images/oh-no.jpeg" />
    </Flex>
  );
}
