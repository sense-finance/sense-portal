/** @jsxImportSource theme-ui */
import { Link, Text, ThemeUIStyleObject } from "theme-ui";
import Icon from "./Icon";

const linkStyles = {
  mt: "0.1rem",
  mr: 2,
  cursor: "pointer",
  px: 3,
  py: 2,
  borderRadius: "medium",
  transition: "background-color 0.2s ease",
  fontFamily: "TT Hoves",
  "&:hover": {
    backgroundColor: "muted",
  },
};

type ExternalLinkProps = {
  href: string;
  sx?: ThemeUIStyleObject;
};

export default function ExternalLink({
  href,
  children,
  ...props
}: React.PropsWithChildren<ExternalLinkProps>): JSX.Element {
  return (
    <Link href={href} target="_blank" rel="noreferrer" sx={{ variant: "links.nostyle" }}>
      <Text
        sx={{
          ...linkStyles,
          display: "flex",
          alignItems: "center",
        }}
        {...props}
      >
        {children}
        <Icon name="arrowTopRight" size={"0.8rem"} sx={{ opacity: 0.8, mb: 2, ml: 1 }} />
      </Text>
    </Link>
  );
}
