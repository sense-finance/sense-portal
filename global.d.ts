interface Navigator {
  msSaveOrOpenBlob(blob: any, defaultName?: string | undefined): void;
}

interface Window {
  ethereum?: {
    isMetaMask?: boolean;
    isTally?: boolean;
    on?: (...args: any[]) => void;
    removeListener?: (...args: any[]) => void;
    autoRefreshOnNetworkChange?: boolean;
    send?: (...args: unknown[]) => void;
  };
}
