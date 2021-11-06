/** @jsxImportSource theme-ui */
import * as React from "react";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@reach/tabs";
import TradeForm from "./TradeForm";

export default function TradeSection(): JSX.Element {
  const [tabIndex, setTabIndex] = React.useState(0);

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <Tabs index={tabIndex} onChange={handleTabsChange}>
      <TabList
        sx={{
          display: "flex",
          backgroundColor: "transparent",
          borderBottom: (theme) => `0.1rem solid ${theme?.colors?.borderGray}`,
        }}
      >
        <Tab
          sx={{
            width: "5.2rem",
            height: "3rem",
            pl: 0,
            fontSize: 2,
            ...(tabIndex === 0
              ? {
                  color: "primary",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "primary",
                }
              : {
                  color: "text",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "border",
                  "&:hover": {
                    color: "primary",
                  },
                }),
          }}
        >
          Trade
        </Tab>
        <Tab
          sx={{
            width: "5.2rem",
            height: "3rem",
            px: 0,
            fontSize: 2,
            ...(tabIndex === 1
              ? {
                  color: "primary",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "primary",
                }
              : {
                  color: "text",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "border",
                  "&:hover": {
                    color: "primary",
                  },
                }),
          }}
        >
          Fix
        </Tab>
      </TabList>

      <TabPanels>
        <TabPanel>
          <TradeForm trade />
        </TabPanel>
        <TabPanel>
          <TradeForm />
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}
