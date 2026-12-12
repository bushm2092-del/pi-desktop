import { getLocales } from "expo-localization";

const en = {
  scan: "Scan pairing QR code",
  enterLink: "Paste pairing link",
  connect: "Continue",
  showCode: "Scan the one-time pairing code from the person who manages your Pi host.",
  cameraPermission: "Allow camera access to scan a pairing code.",
  allowCamera: "Allow camera access",
  openSettings: "Open settings",
  cancel: "Cancel",
  invalidCode: "This invitation does not contain a valid Pi pairing link.",
  scanAgain: "Scan again",
  loading: "Loading",
  loadError: "Could not load the workspace. Check your connection and try again.",
  saveError: "Could not save the workspace on this device.",
  retry: "Retry",
};

export const copy: typeof en =
  getLocales()[0]?.languageCode === "zh"
    ? {
        scan: "扫描配对二维码",
        enterLink: "粘贴配对链接",
        connect: "继续",
        showCode: "请扫描 Pi 主机管理员发给你的一次性配对二维码。",
        cameraPermission: "请允许使用相机扫描配对二维码。",
        allowCamera: "允许使用相机",
        openSettings: "打开系统设置",
        cancel: "取消",
        invalidCode: "这个邀请未包含有效的 Pi 配对链接。",
        scanAgain: "重新扫描",
        loading: "正在加载",
        loadError: "无法加载工作区。请检查网络后重试。",
        saveError: "无法在此设备上保存工作区。",
        retry: "重试",
      }
    : en;
