/** @jsx jsx */
import { Box, Flex, NavLink, jsx } from 'theme-ui';
import Header from '../Header';

import { fadeIn } from '../../lib/keyframes';

type Props = {
  fade?: boolean;
  home?: boolean;
};

const siteTitle = 'Sense Protocol';

export default function PrimaryLayout({
  children,
  fade = true,
  home = false,
  ...props
}: React.PropsWithChildren<Props>) {
  return (
    <div>
      {/* Header */}
      <Header />

      {/* Body */}
      <Flex
        sx={{
          mx: 'auto',
          width: '100%',
          flexDirection: 'column',
          minHeight: '100vh',
          animation: fade ? `${fadeIn} 350ms ease` : undefined,
        }}
        {...props}
      >
        <Box
          as="main"
          sx={{ width: '100%', flex: '1 1 auto', variant: 'layout.main' }}
        >
          {children}
        </Box>

        {/* Footer */}
        <footer
          sx={{
            pt: 4,
            pb: 3,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            variant: 'styles.footer',
            fontSize: 2,
          }}
        >
          <NavLink
            href="/"
            target="_blank"
            variant="footer"
            p={1}
            sx={{ fontWeight: 400, fontSize: 2 }}
          >
            Terms
          </NavLink>
          <NavLink
            href="/"
            target="_blank"
            variant="footer"
            p={2}
            sx={{ fontWeight: 400, fontSize: 2 }}
          >
            Privacy Policy
          </NavLink>
          <NavLink
            href="/"
            target="_blank"
            variant="footer"
            p={2}
            sx={{ fontWeight: 400, fontSize: 2 }}
          >
            Status
          </NavLink>
          <div sx={{ mx: 'auto' }} />
          <div sx={{ p: 2 }}>© 2021 Sense Labs</div>
        </footer>
      </Flex>
    </div>
  );
}
