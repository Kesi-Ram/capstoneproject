
const readline = require("node:readline");
const { spawn } = require("node:child_process");
const path = require("node:path");

// Create a menu that accepts keyboard input
const menu = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Start a React application

function startPortal(folder, port) {
  const projectFolder = path.join(__dirname, ...folder);

  const args = [
    "run",
    "dev",
    "--",
    "--port",
    String(port),
    "--strictPort",
    "--open"
  ];

  let command = "npm";
  let commandArgs = args;

  // Windows runs npm through cmd.exe
  if (process.platform === "win32") {
    command = "cmd.exe";
    commandArgs = ["/d", "/c", "npm", ...args];
  }

  const server = spawn(command, commandArgs, {
    cwd: projectFolder,
    stdio: "inherit"
  });

  server.on("error", (error) => {
    console.error("Failed to start portal:", error.message);
  });
}


// Show the terminal menu
console.log("\n=== FMO SYSTEM LAUNCHER ===");
console.log("[1] Start Admin Portal");
console.log("[2] Start Requester Portal");
console.log("[3] Start Both Portals");
console.log("[4] Exit");

menu.question("\nChoose an option: ", (choice) => {
  menu.close();

  if (choice === "1" || choice === "3") {
    console.log("Starting Admin...");
    startPortal(["capstone", "admin"], 5173);
  }

  if (choice === "2" || choice === "3") {
    console.log("Starting Requester...");
    startPortal(["capstone", "user", "uc-sarf-user"], 5174);
  }

  if (choice === "4") {
    console.log("Exiting...");
  }

  if (!["1", "2", "3", "4"].includes(choice)) {
    console.log("Invalid option.");
  }
});

