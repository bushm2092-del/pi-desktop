import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { withIosSigning } from "./mobile-ios-signing.mjs";

if (process.platform !== "darwin" || spawnSync("xcodebuild", ["-version"]).status !== 0) {
  throw new Error("Packaging Pi Mobile for iOS requires macOS with full Xcode selected");
}

const root = fileURLToPath(new URL("../", import.meta.url));
const mobile = join(root, "packages/mobile");
const ios = join(mobile, "ios");
const output = resolve(root, process.env.PI_MOBILE_OUTPUT_DIR || "release/mobile");
const { expo } = JSON.parse(readFileSync(join(mobile, "app.json"), "utf8"));
const work = mkdtempSync(join(tmpdir(), "pi-ios-"));

try {
  withIosSigning(work, expo.ios.bundleIdentifier, ({ team, uuid, env }) => {
    const run = (command, args, cwd = ios) => execFileSync(command, args, { cwd, env, stdio: "inherit" });
    run("pnpm", ["exec", "expo", "prebuild", "--platform", "ios", "--no-install"], mobile);
    run("pod", ["install"]);
    const workspaces = readdirSync(ios).filter((name) => name.endsWith(".xcworkspace"));
    if (workspaces.length !== 1) throw new Error("Expected one Pi Mobile Xcode workspace");

    const archive = join(work, "PiMobile.xcarchive");
    run("xcodebuild", [
      "-workspace",
      workspaces[0],
      "-scheme",
      basename(workspaces[0], ".xcworkspace"),
      "-configuration",
      "Release",
      "-destination",
      "generic/platform=iOS",
      "-archivePath",
      archive,
      "archive",
    ]);

    const options = join(work, "ExportOptions.plist");
    const settings = {
      destination: "export",
      method: "app-store-connect",
      signingStyle: "manual",
      signingCertificate: "Apple Distribution",
      teamID: team,
      provisioningProfiles: { [expo.ios.bundleIdentifier]: uuid },
      manageAppVersionAndBuildNumber: false,
    };
    execFileSync(
      "python3",
      [
        "-c",
        "import json, plistlib, sys; plistlib.dump(json.load(sys.stdin), open(sys.argv[1], 'wb'))",
        options,
      ],
      { env, input: JSON.stringify(settings) },
    );
    const exported = join(work, "exported");
    run("xcodebuild", [
      "-exportArchive",
      "-archivePath",
      archive,
      "-exportOptionsPlist",
      options,
      "-exportPath",
      exported,
    ]);
    const artifacts = readdirSync(exported).filter((name) => name.endsWith(".ipa"));
    if (artifacts.length !== 1) throw new Error("Expected one signed Pi Mobile IPA");
    mkdirSync(output, { recursive: true });
    const ipa = join(output, "pi-mobile-ios.ipa");
    copyFileSync(join(exported, artifacts[0]), ipa);
    console.log(ipa);
  });
} finally {
  rmSync(work, { recursive: true, force: true });
}
