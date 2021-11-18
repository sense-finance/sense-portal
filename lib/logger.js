import log from "loglevel";

log.debug("loglevel level before setDefaultLevel: ", log.getLevel());
log.setDefaultLevel(process.env.REACT_APP_LOG_LEVEL || 1);
log.debug("loglevel level after setDefaultLevel: ", log.getLevel());

const isServer = typeof window === "undefined";
if (!isServer) window.log = log;

export default log;
