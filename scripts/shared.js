const { exec } = require("child_process");

function execShellCommand(cmd, cwd = null, pipe = false) {
  return new Promise((resolve, reject) => {
    if (cwd) {
      const _process = exec(cmd, { cwd }, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        }
        resolve(stdout ? stdout : stderr);
      });
      if (pipe) _process.stdout.pipe(process.stdout);
    } else {
      const _process = exec(cmd, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        }
        resolve(stdout ? stdout : stderr);
      });
      if (pipe) _process.stdout.pipe(process.stdout);
    }
  });
}

module.exports.execShellCommand = execShellCommand;
