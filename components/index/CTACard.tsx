/** @jsx jsx */
import { Box, Link as InternalLink, Text, Flex, jsx } from 'theme-ui';
import Link from 'next/link';

import Icon from '../Icon';

type Props = {
  title: string;
  href?: string;
  icon?: string;
  children: React.ReactNode;
};

export default function CTACard({
  icon,
  title,
  children,
  href,
  ...props
}: Props) {
  return (
    <Link href={{ pathname: href }} passHref>
      <InternalLink
        sx={{
          color: 'text',
          fontWeight: '400',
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
            borderColor: '#D4D9E180',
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
            <Text
              mt="2"
              mb="1"
              sx={{
                fontSize: [4, 5],
                textAlign: 'left',
                fontWeight: ['500', '400'],
              }}
            >
              {title}
            </Text>
            <Text
              sx={{
                fontSize: [2, 3],
                color: 'onBackground',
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
