import { Flex, Text, Box } from "theme-ui";
import useAccountsStore from "@/stores/accounts";
import AccountSelect from "@/components/header/AccountSelect";
import PrimaryLayout from "@/components/Layouts/Primary";
import useAuth from "@/lib/hooks/useAuth";

const Wrapper = ({ children }) => (
  <Flex
    sx={{
      flexDirection: "column",
      height: "100%",
      width: "100%",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    {children}
  </Flex>
);

function ConnectWallet({ children }) {
  const account = useAccountsStore((state) => state.currentAccount);
  const { isBetaUser, isPending } = useAuth(account?.address);

  return account && isBetaUser ? (
    children
  ) : (
    <PrimaryLayout>
      <Wrapper>
        {!isPending && (
          <>
            {!account && <Box sx={{ mb: 3, fontSize: 3 }}>Connect your account to get started</Box>}
            {account && !isBetaUser && (
              <Box sx={{ mb: 3, fontSize: 3 }}>Sorry! Access is currently beta-only</Box>
            )}
            <AccountSelect />
          </>
        )}
      </Wrapper>
    </PrimaryLayout>
  );
}

export default ConnectWallet;
