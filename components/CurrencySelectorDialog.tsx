/** @jsxImportSource theme-ui */
import {
  Box,
  Text,
  Button,
  Flex,
  Link as ThemeUILink,
  Heading,
  Card,
  Divider as ThemeUIDivider,
  DividerProps,
  Switch,
  Label,
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import * as Dialog from "@/components/Dialog";

export function CurrencySelectorDialog({ open, onOpenChange, tokenByAddress }): JSX.Element {
  const bpi = useBreakpointIndex();

  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button
          variant="primaryOutline"
          sx={{
            px: 3,
            py: 1,
            m: "0 auto",
          }}
        >
          Fix Rate
        </Button>
      }
    >
      <Dialog.Content
        aria-label="open fixed rate"
        sx={{
          ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop" }),
          p: 2,
          borderRadius: "medium",
        }}
      >
        echate currency
      </Dialog.Content>
    </Dialog.Root>
  );
}
