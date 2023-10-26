/** @jsxImportSource theme-ui */
import { Box, Text, ThemeUIStyleObject } from "theme-ui";

interface BannerProps {
  sx?: ThemeUIStyleObject;
}

export default function Banner(props: BannerProps): JSX.Element {
  return (
    <Box
      as="header"
      id="banner"
      sx={{
        width: "100%",
        zIndex: 2,
        position: "relative",
        backgroundColor: "#FFD600",
        py: 3,
      }}
      {...props}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: "90%",
          mx: "auto",
          textAlign: "center",
        }}
      >
        <Text
          sx={{
            fontSize: "0.8em",
            color: "black",
          }}
        >
          The Sense Project is winding down and the UI will be deprecated in Q4 2023. We encourage users to withdraw any remaining funds via the existing <a sx={{ color: "#45a6ff", textDecoration: "none"}} href="https://app.sense.finance/eth-mainnet" target="_blank" rel="noopener noreferrer">Portal UI</a> by December 1, 2023. For more info, check out our <a sx={{ color: "#45a6ff", textDecoration: "none"}} href="https://medium.com/sensefinance" target="_blank" rel="noopener noreferrer">pinned post</a>.
        </Text>
      </Box>
    </Box>
  );
}
