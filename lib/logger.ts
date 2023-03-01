// @ts-nocheck

import log from "loglevel";
import prefix from "loglevel-plugin-prefix";

prefix.reg(log);
prefix.apply(log, {
  template: "[%t][%n] %l:",
});

log.setLevel(+process.env.NEXT_PUBLIC_LOG_LEVEL || log.levels.INFO);

const isServer = typeof window === "undefined";
if (!isServer) window.log = log;

export default log;
