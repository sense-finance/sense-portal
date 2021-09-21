/** @jsxImportSource theme-ui */
import { Box, Link as InternalLink, Text, Flex, Themed, jsx } from 'theme-ui';
import { darken, alpha } from '@theme-ui/color';
import Link from 'next/link';

import Icon from '../Icon';

type Props = {
  title: string;
  href?: string;
  icon?: string;
  children: React.ReactNode;
};

export default function CTACard({ icon, title, children, href, ...props }: Props) {
  return (
    <Link href={{ pathname: href }} passHref>
      <InternalLink
        sx={{
          color: 'text',
          fontWeight: 'body',
        }}
        href={href}
        variant="nostyle"
      >
        <Box
          sx={{
            px: 4,
            py: 3,
            width: 'ctaCard',
            border: '2px solid',
            // borderColor: darken('muted', 0.05),
            borderRadius: 'medium',
            transition: 'color 0.15s ease, border-color 0.15s ease',
          }}
          {...props}
        >
          {/* <Flex
            sx={{
              flexDirection: "row",
              justifyContent: "space-between",
            }}
          >
            <Icon name={icon} size="4" />
            <Icon ml="2" name="arrowTopRight" size="2" color="onSecondary" />
          </Flex> */}
          <Flex
            sx={{
              flexDirection: 'column',
              justifyContent: 'flex-start',
              height: [null, 'auto'],
            }}
          >
            <Themed.h3
              sx={{
                mt: 2,
                mb: 1,
                fontSize: [4, 5],
                textAlign: 'left',
                fontWeight: ['semiBold', 'body'],
              }}
            >
              {title}
            </Themed.h3>
            <Text
              sx={{
                fontSize: [2, 3],
                // color: alpha("text", 0.75),
                whiteSpace: 'initial',
              }}
            >
              {children}
            </Text>
          </Flex>
        </Box>
      </InternalLink>
    </Link>
  );
}
