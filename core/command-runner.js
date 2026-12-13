import { exec } from "node:child_process";
import { getRoot } from "./workspace.js";

export async function runCommand(command, workingDirectory = null) {
  const root = workingDirectory || await getRoot();

  const result = await new Promise(function (resolve) {
    exec(
      command,
      {
        cwd: root,
        windowsHide: true
      },
      function (error, stdout, stderr) {
        let output = "";

        if (error) {
          output += "ERROR:\n" + error.message + "\n\n";
        }

        output += "STDOUT:\n" + stdout + "\n\n";
        output += "STDERR:\n" + stderr;

        resolve(output);
      }
    );
  });

  return {
    content: [
      {
        type: "text",
        text: String(result)
      }
    ]
  };
}

export default runCommand;
