import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const mobile = join(root, "packages/mobile");
const android = join(mobile, "android");
const output = resolve(root, process.env.PI_MOBILE_OUTPUT_DIR || "release/mobile");
const windows = process.platform === "win32";
const architectures = process.env.PI_ANDROID_ARCHITECTURES;
if (
  architectures &&
  !/^(?:armeabi-v7a|arm64-v8a|x86|x86_64)(?:,(?:armeabi-v7a|arm64-v8a|x86|x86_64))*$/.test(architectures)
) {
  throw new Error("Invalid PI_ANDROID_ARCHITECTURES");
}
const suffix = architectures ? `-${architectures.replace("arm64-v8a", "arm64").replaceAll(",", "-")}` : "";
const apk = join(output, `pi-mobile-android${suffix}.apk`);
const { PI_ANDROID_KEYSTORE_BASE64: encodedKeystore, ...env } = process.env;
const credentials = ["PI_ANDROID_KEYSTORE_PASSWORD", "PI_ANDROID_KEY_ALIAS", "PI_ANDROID_KEY_PASSWORD"];
const signing = Boolean(encodedKeystore || env.PI_ANDROID_KEYSTORE_PATH);
if (encodedKeystore && env.PI_ANDROID_KEYSTORE_PATH) throw new Error("Provide one Android keystore source");
if (
  (signing || env.PI_ANDROID_REQUIRE_SIGNING === "1" || credentials.some((key) => env[key])) &&
  (!signing || credentials.some((key) => !env[key]))
) {
  throw new Error(`Android release signing requires a keystore and ${credentials.join(", ")}`);
}
if (env.PI_ANDROID_KEYSTORE_PATH) env.PI_ANDROID_KEYSTORE_PATH = resolve(env.PI_ANDROID_KEYSTORE_PATH);
const run = (command, args, cwd) =>
  execFileSync(command, args, { cwd, env, stdio: "inherit", shell: windows });

const temp = encodedKeystore ? mkdtempSync(join(tmpdir(), "pi-android-signing-")) : undefined;
try {
  if (temp) {
    env.PI_ANDROID_KEYSTORE_PATH = join(temp, "release.jks");
    writeFileSync(env.PI_ANDROID_KEYSTORE_PATH, Buffer.from(encodedKeystore, "base64"), { mode: 0o600 });
  }
  run("pnpm", ["exec", "expo", "prebuild", "--platform", "android", "--no-install"], mobile);
  run(
    windows ? "gradlew.bat" : "./gradlew",
    [":app:assembleRelease", ...(architectures ? [`-PreactNativeArchitectures=${architectures}`] : [])],
    android,
  );
  mkdirSync(output, { recursive: true });
  copyFileSync(join(android, "app/build/outputs/apk/release/app-release.apk"), apk);
  console.log(apk);
} finally {
  if (temp) {
    try {
      unlinkSync(env.PI_ANDROID_KEYSTORE_PATH);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    } finally {
      rmdirSync(temp);
    }
  }
}
