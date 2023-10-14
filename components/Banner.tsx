/** @jsxImportSource theme-ui */
import Link from "next/link";
import {
  Flex,
  Box,
  Text,
  ThemeUIStyleObject,
} from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

interface BannerProps {
  sx?: ThemeUIStyleObject;
}

export default function Banner(props: BannerProps): JSX.Element {
  const post = "sense post"

  return (
    <Box
      as="header"
      id="banner"
      sx={{
        width: "100%",
        zIndex: 2,
        position: 'relative',
        backgroundColor: "#FFD600",
        py: 3,
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: "90%",
          mx: "auto",
          textAlign: "center",
        }}
      >
        <Text sx={{
          fontSize: "0.8em",
          color: "black",
        }}>
          Sense V1 will be sunsetting by the end of Q4 2023. While contracts will remain functional in a permissionless manner, there will be no support for the Portal UI. Consider withdrawing any position you may have. For more info, check out our post <a sx={{ color: "#45a6ff", textDecoration: "none"}} href="https://medium.com/sensefinance" target="_blank"><b>here</b></a>.
        </Text>
      </Box>
    </Box>
  );
}