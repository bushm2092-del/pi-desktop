const { IOSConfig, withAppBuildGradle, withXcodeProject } = require("expo/config-plugins");

const androidSigning = `
// Pi Mobile distribution signing
def piReleaseKeystore = System.getenv("PI_ANDROID_KEYSTORE_PATH")
if (piReleaseKeystore) {
    android {
        signingConfigs {
            piRelease {
                storeFile file(piReleaseKeystore)
                storePassword System.getenv("PI_ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("PI_ANDROID_KEY_ALIAS")
                keyPassword System.getenv("PI_ANDROID_KEY_PASSWORD")
            }
        }
        buildTypes {
            release {
                signingConfig signingConfigs.piRelease
            }
        }
    }
}
`;

module.exports = function withReleaseSigning(config) {
  config = withAppBuildGradle(config, (settings) => {
    if (!settings.modResults.contents.includes("// Pi Mobile distribution signing")) {
      if (settings.modResults.language !== "groovy")
        throw new Error("Pi Mobile expects a Groovy Gradle file");
      settings.modResults.contents += androidSigning;
    }
    return settings;
  });

  const team = process.env.PI_IOS_TEAM_ID;
  const profile = process.env.PI_IOS_PROFILE_UUID;
  if (!team || !profile) return config;
  return withXcodeProject(config, (settings) => {
    const project = settings.modResults;
    const { target } = IOSConfig.XcodeUtils.getApplicationNativeTarget({
      project,
      projectName: settings.modRequest.projectName,
    });
    const [, release] = IOSConfig.XcodeUtils.getBuildConfigurationForListIdAndName(project, {
      configurationListId: target.buildConfigurationList,
      buildConfiguration: "Release",
    });
    Object.assign(release.buildSettings, {
      CODE_SIGN_STYLE: "Manual",
      CODE_SIGN_IDENTITY: '"Apple Distribution"',
      DEVELOPMENT_TEAM: team,
      PROVISIONING_PROFILE_SPECIFIER: profile,
    });
    return settings;
  });
};
