import { app, Menu, nativeImage, Tray } from "electron";

export function createBackgroundTray(icon: string, open: () => void) {
  const tray = new Tray(nativeImage.createFromPath(icon).resize({ width: 22, height: 22 }));
  const chinese = app.getPreferredSystemLanguages()[0]?.startsWith("zh");
  tray.setToolTip("Pi Desktop");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: chinese ? "打开 Pi Desktop" : "Open Pi Desktop", click: open },
      { role: "quit", label: chinese ? "退出 Pi Desktop" : "Quit Pi Desktop" },
    ]),
  );
  tray.on("click", open);
  return tray;
}
