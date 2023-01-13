/** @jsxImportSource theme-ui */
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Stack } from "raam";
import { Box, Button, Flex } from "theme-ui";
import Icon from "@/components/Icon";
import KeyboardKey from "@/components/KeyboardKey";
import Tooltip from "@/components/Tooltip";
import { useHotkeys } from "react-hotkeys-hook";

interface PaginationProps {
  canNextPage: boolean;
  canPreviousPage: boolean;
  page: number;
  pageCount: number;
  onPreviousPage: () => void;
  onNextPage: () => void;
}

export default function Pagination({
  canNextPage,
  canPreviousPage,
  page,
  pageCount,
  onPreviousPage,
  onNextPage,
}: PaginationProps): JSX.Element | null {
  const bpi = useBreakpointIndex();

  useHotkeys(
    "right",
    () => {
      if (canNextPage) onNextPage();
    },
    {},
    [canNextPage, onNextPage, page]
  );

  useHotkeys(
    "left",
    () => {
      if (canPreviousPage) onPreviousPage();
    },
    {},
    [canNextPage, onPreviousPage, page]
  );

  return pageCount > 1 ? (
    <Flex sx={{ mx: 3, mt: 4, justifyContent: ["center", "flex-end"] }}>
      <Box>
        <Button
          variant="secondary"
          sx={{ border: "none", transition: "none" }}
          onClick={onPreviousPage}
          disabled={!canPreviousPage}
        >
          <Icon name="chevronLeft" size={["1.6rem", "1.2rem"]} />
        </Button>{" "}
        <Button
          variant="secondary"
          sx={{ border: "none", transition: "none" }}
          onClick={onNextPage}
          disabled={!canNextPage}
        >
          <Icon name="chevronRight" size={["1.6rem", "1.2rem"]} />
        </Button>{" "}
        <Flex
          sx={{
            display: "inline-flex",
            alignItems: "center",
            color: "text",
            fontSize: ["1.8rem", 2],
          }}
        >
          <span sx={{ pl: 2 }}>
            Page <strong>{page + 1} </strong>of <strong>{Math.max(pageCount, 1)}</strong>{" "}
          </span>
          {bpi > 0 ? (
            <Flex sx={{ ml: 2 }}>
              <Tooltip
                sx={{ width: "18rem" }}
                content={
                  <Stack gap={2}>
                    <strong sx={{ fontSize: 2 }}>Shortcuts</strong>
                    <Stack gap={2}>
                      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                        Next page
                        <KeyboardKey>→</KeyboardKey>
                      </Flex>
                      <Flex sx={{ justifyContent: "space-between", alignItems: "center" }}>
                        Previous page
                        <KeyboardKey>←</KeyboardKey>
                      </Flex>
                    </Stack>
                  </Stack>
                }
              >
                <Flex sx={{ alignItems: "center" }}>
                  <Icon name="info" sx={{ color: "text", opacity: 0.75 }} />
                </Flex>
              </Tooltip>
            </Flex>
          ) : null}
        </Flex>
      </Box>
    </Flex>
  ) : null;
}
