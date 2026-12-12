import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const profileInfo = `
from datetime import datetime, timezone
import json
import plistlib
import sys

profile = plistlib.load(sys.stdin.buffer)
entitlements = profile["Entitlements"]
if profile.get("ProvisionedDevices") or profile.get("ProvisionsAllDevices") or entitlements.get("get-task-allow"):
    sys.exit("An App Store Connect provisioning profile is required")
if profile["ExpirationDate"].replace(tzinfo=timezone.utc) <= datetime.now(timezone.utc):
    sys.exit("The iOS provisioning profile has expired")
print(json.dumps({
    "team": profile["TeamIdentifier"][0],
    "uuid": profile["UUID"],
    "app": entitlements["application-identifier"].partition(".")[2],
}))
`;

function security(...args) {
  const result = spawnSync("security", args, { encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`security ${args[0]} failed`);
  return result.stdout;
}

export function withIosSigning(work, bundleId, build) {
  const {
    PI_IOS_CERTIFICATE_BASE64: certificate,
    PI_IOS_CERTIFICATE_PASSWORD: password,
    PI_IOS_PROFILE_BASE64: provisioning,
    ...env
  } = process.env;
  if (!certificate || password === undefined || !provisioning) {
    throw new Error("Set PI_IOS_CERTIFICATE_BASE64, PI_IOS_CERTIFICATE_PASSWORD and PI_IOS_PROFILE_BASE64");
  }
  const p12 = join(work, "distribution.p12");
  const profile = join(work, "distribution.mobileprovision");
  writeFileSync(p12, Buffer.from(certificate, "base64"), { mode: 0o600 });
  writeFileSync(profile, Buffer.from(provisioning, "base64"), { mode: 0o600 });

  const { team, uuid, app } = JSON.parse(
    execFileSync("python3", ["-c", profileInfo], {
      env,
      input: security("cms", "-D", "-i", profile),
      encoding: "utf8",
    }),
  );
  if (!/^[A-Z0-9]{10}$/.test(team) || !/^[a-f0-9-]{36}$/i.test(uuid) || app !== bundleId) {
    throw new Error(`The provisioning profile must match ${bundleId}`);
  }

  const profiles = join(homedir(), "Library", "Developer", "Xcode", "UserData", "Provisioning Profiles");
  const installedProfile = join(profiles, `${uuid}.mobileprovision`);
  const keychain = join(work, "build.keychain-db");
  const keychainPassword = randomBytes(24).toString("hex");
  const existing = security("list-keychains", "-d", "user")
    .trim()
    .split("\n")
    .map((line) => line.trim().replace(/^"|"$/g, ""))
    .filter(Boolean);
  let createdProfile = false;
  let createdKeychain = false;
  let changedSearchList = false;
  try {
    mkdirSync(profiles, { recursive: true });
    if (existsSync(installedProfile)) {
      if (!readFileSync(installedProfile).equals(readFileSync(profile))) {
        throw new Error("A different provisioning profile with the same UUID is already installed");
      }
    } else {
      copyFileSync(profile, installedProfile, constants.COPYFILE_EXCL);
      createdProfile = true;
    }
    security("create-keychain", "-p", keychainPassword, keychain);
    createdKeychain = true;
    security("set-keychain-settings", "-lut", "21600", keychain);
    security("unlock-keychain", "-p", keychainPassword, keychain);
    security("import", p12, "-k", keychain, "-P", password, "-T", "/usr/bin/codesign");
    security("set-key-partition-list", "-S", "apple-tool:,apple:", "-s", "-k", keychainPassword, keychain);
    if (!security("find-identity", "-v", "-p", "codesigning", keychain).includes("Apple Distribution:")) {
      throw new Error("The certificate must contain an Apple Distribution signing identity");
    }
    security("list-keychains", "-d", "user", "-s", keychain, ...existing);
    changedSearchList = true;
    return build({ team, uuid, env: { ...env, PI_IOS_TEAM_ID: team, PI_IOS_PROFILE_UUID: uuid } });
  } finally {
    try {
      if (changedSearchList) security("list-keychains", "-d", "user", "-s", ...existing);
    } finally {
      try {
        if (createdKeychain) security("delete-keychain", keychain);
      } finally {
        if (createdProfile) unlinkSync(installedProfile);
      }
    }
  }
}
