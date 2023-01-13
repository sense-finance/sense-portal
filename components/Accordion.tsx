/** @jsxImportSource theme-ui */
import { ForwardedRef, forwardRef, PropsWithChildren } from "react";
import * as RadixAccordion from "@radix-ui/react-accordion";
import { keyframes } from "@emotion/react";
import { Heading } from "theme-ui";

import Icon from "@/components/Icon";

const slideDown = keyframes({
  from: { height: 0 },
  to: { height: "var(--radix-accordion-content-height)" },
});

const slideUp = keyframes({
  from: { height: "var(--radix-accordion-content-height)" },
  to: { height: 0 },
});

interface AccordionItemProps extends RadixAccordion.AccordionItemProps {
  title: string;
}

type ItemProps = PropsWithChildren<AccordionItemProps>;

function AccordionItem(
  { title, children, ...props }: ItemProps,
  ref?: ForwardedRef<HTMLButtonElement>
): JSX.Element {
  return (
    <RadixAccordion.Item
      sx={{
        overflow: "hidden",
      }}
      {...props}
    >
      <RadixAccordion.Header asChild>
        <RadixAccordion.Trigger
          sx={{
            all: "unset",
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            cursor: "pointer",
            py: 2,
            "&[disabled] ": { opacity: 0.5, cursor: "default" },
          }}
          ref={ref}
        >
          <Heading
            as="h3"
            variant="styles.h3"
            sx={{ my: 0, color: "mutedNeutral", "&:hover": { color: "text" }, transition: "color 0.2s" }}
          >
            {title}
          </Heading>
          <Icon
            name="chevronDown"
            size="1.2rem"
            sx={{
              transition: "transform 0.2s",
              "[data-state=open] > &": { transform: "rotate(180deg)" },
            }}
          />
        </RadixAccordion.Trigger>
      </RadixAccordion.Header>
      <RadixAccordion.Content
        sx={{
          overflow: "hidden",
          '&[data-state="open"]': {
            animation: `${slideDown} 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards`,
          },
          '&[data-state="closed"]': {
            animation: `${slideUp} 300ms cubic-bezier(0.87, 0, 0.13, 1) forwards`,
          },
        }}
      >
        {children}
      </RadixAccordion.Content>
    </RadixAccordion.Item>
  );
}

type RootProps = PropsWithChildren<Omit<RadixAccordion.AccordionMultipleProps, "type">>;

function AccordionRoot({ children, ...props }: RootProps): JSX.Element {
  return (
    <RadixAccordion.Root type="multiple" {...props}>
      {children}
    </RadixAccordion.Root>
  );
}

const Root = AccordionRoot;
const Item = forwardRef(AccordionItem);

export { Root, Item };
export type { RootProps, ItemProps };
