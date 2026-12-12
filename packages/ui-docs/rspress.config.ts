import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { getConfig } from "@lingui/conf";
import { pluginBabel } from "@rsbuild/plugin-babel";
import { defineConfig } from "@rspress/core";
import { pluginPreview } from "@rspress/plugin-preview";

const fromConfig = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const require = createRequire(import.meta.url);
const linguiConfig = fromConfig("../web/lingui.config.ts");
const lingui = getConfig({ configPath: linguiConfig });

export default defineConfig({
  root: fromConfig("./docs"),
  outDir: "dist",
  title: "Pi Desktop",
  description: "Pi Desktop 组件、图标与主题规范",
  lang: "zh",
  // The Markdown renderer mounts previews with mock nodes that cannot provide DOM measurements.
  llms: false,
  icon: new URL("../web/public/pi-badge.svg", import.meta.url).href,
  logo: { light: "/pi-badge.svg", dark: "/pi-badge.svg" },
  plugins: [pluginPreview()],
  builderConfig: {
    resolve: {
      alias: {
        "@": fromConfig("../web/src"),
        "@ui-docs": fromConfig("./src"),
        // The application previews use the browser platform entry during HTML prerendering as well.
        "@pi-desktop/platform/renderer": fromConfig("../platform/src/renderer.ts"),
      },
    },
    server: { publicDir: { name: fromConfig("../web/public") } },
    plugins: [
      pluginBabel({
        include: [fromConfig("../ui/src"), fromConfig("../web/src")],
        babelLoaderOptions(options) {
          options.plugins ??= [];
          options.plugins.push(["@lingui/babel-plugin-lingui-macro", { linguiConfig: lingui }]);
        },
      }),
    ],
    tools: {
      rspack: {
        module: {
          rules: [
            {
              test: /\.po$/,
              use: {
                loader: require.resolve("@lingui/loader"),
                options: { config: linguiConfig, failOnCompileError: true },
              },
            },
          ],
        },
      },
    },
  },
});
