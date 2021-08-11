/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Text, jsx } from "theme-ui";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "../lib/keyframes";
import Icon from "./Icon";

const ACTION_KEY_DEFAULT = ["Ctrl", "Control"];
const ACTION_KEY_APPLE = ["⌘", "Command"];

function Hit(props: any) {
  const { hit, children } = props;
  return (
    <Link href={hit.url} passHref>
      <a>{children}</a>
    </Link>
  );
}

export const SearchButton = React.forwardRef(function SearchButton(props: any, ref) {
  const [actionKey, setActionKey] = React.useState<string[]>(ACTION_KEY_APPLE);
  React.useEffect(() => {
    if (typeof navigator === "undefined") return;
    const isMac = /(Mac|iPhone|iPod|iPad)/i.test(navigator.platform);
    if (!isMac) {
      setActionKey(ACTION_KEY_DEFAULT);
    }
  }, []);

  return (
    <Button
      sx={{
        flex: "1",
        mx: 6,
        lineHeight: "1.2",
        w: "100%",
        bg: "muted",
        whiteSpace: "nowrap",
        display: "flex",
        outline: 0,
        px: 4,
        py: 3,
        borderRadius: "roundish",
      }}
      {...props}
    >
      {/* <SearchIcon /> */}
      <Flex sx={{ w: "full", ml: 3, alignItems: "center" }}>
        <Icon name="search" sx={{ color: "text", mr: 3 }} />
        <Text sx={{ align: "left", flex: "1", fontWeight: "normal" }}>Search</Text>
        {/* <HStack spacing="4px">
          <VisuallyHidden>Press </VisuallyHidden>
          <Kbd color="gray.500" rounded="2px">
            <chakra.div as="abbr" title={actionKey[1]} textDecoration="none !important">
              {ACTION_KEY_APPLE[0]}
            </chakra.div>
          </Kbd>
          <VisuallyHidden> and </VisuallyHidden>
          <Kbd color="gray.500" rounded="2px">
            K
          </Kbd>
          <VisuallyHidden> to search</VisuallyHidden>
        </HStack> */}
      </Flex>
    </Button>
  );
});

export default function Search() {
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const searchButtonRef = React.useRef();
  const [initialQuery, setInitialQuery] = React.useState(null);

  const onOpen = React.useCallback(() => {
    setIsOpen(true);
  }, [setIsOpen]);

  const onClose = React.useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  const onInput = React.useCallback(
    (e) => {
      setIsOpen(true);
      setInitialQuery(e.key);
    },
    [setIsOpen, setInitialQuery]
  );

  const bpi = useBreakpointIndex();

  return (
    <>
      <SearchButton onClick={onOpen} ref={searchButtonRef} />
      <DialogOverlay isOpen={isOpen} onDismiss={onClose}>
        <DialogContent
          aria-label="Search"
          sx={
            bpi === 0
              ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
              : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "450px" }
          }
        >
          <Flex sx={{ flexDirection: "column", alignItems: "center", mb: 3 }}>
            <Flex sx={{ alignItems: "center" }}>
              <Text variant="caps" sx={{ alignItems: "center" }}>
                Search
              </Text>
            </Flex>
          </Flex>
        </DialogContent>
      </DialogOverlay>
    </>
  );
}
