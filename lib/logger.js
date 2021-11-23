import log from "loglevel";
import prefix from "loglevel-plugin-prefix";

prefix.reg(log);
prefix.apply(log, {
  template: "[%t][%n] %l:",
});

log.debug("loglevel level before setDefaultLevel: ", log.getLevel());
log.setLevel(process.env.NEXT_PUBLIC_LOG_LEVEL || log.levels.TRACE);
log.debug("loglevel level after setDefaultLevel: ", log.getLevel());

const isServer = typeof window === "undefined";
if (!isServer) window.log = log;

export default log;
