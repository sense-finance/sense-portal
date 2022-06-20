/** @jsxImportSource theme-ui */
import { Link, ThemeUIStyleObject } from "theme-ui";
import Icon from "./Icon";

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
    <Link
      href={href}
      target="_blank"
      rel="noreferrer"
      sx={{
        variant: "links.nostyle",
        fontFamily: "TT Hoves",
        display: "inline-flex",
        alignItems: "center",
        "&:hover": {
          color: "mutedPrimary",
        },
      }}
      {...props}
    >
      {children}
      <Icon name="arrowTopRight" size={"0.8rem"} sx={{ opacity: 0.8, mb: 2, ml: 1 }} />
    </Link>
  );
}
