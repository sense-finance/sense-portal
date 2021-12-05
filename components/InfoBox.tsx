/** @jsxImportSource theme-ui */
import { Flex, ThemeUIStyleObject } from "theme-ui";

type InfoBoxProps = {
  flex?: boolean;
  sx?: ThemeUIStyleObject;
};

export default function InfoBox({ children, ...props }: React.PropsWithChildren<InfoBoxProps>): JSX.Element {
  return (
    <Flex
      sx={{
        borderLeft: "0.4rem solid",
        borderColor: "primary",
        borderRadius: "small",
        fontSize: 1,
        justifyContent: "space-between",
        backgroundColor: "lighterPrimary",
      }}
      {...props}
    >
      <p
        sx={{
          m: 0,
          py: 2,
          px: 4,
        }}
      >
        {children}
      </p>
    </Flex>
  );
}
