import { ConnectorName } from "@/lib/connectors";

type Account = {
  name: ConnectorName;
  address: string;
  type: string;
};

export default Account;
