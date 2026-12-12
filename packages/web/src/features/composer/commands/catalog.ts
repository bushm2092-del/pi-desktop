import { msg } from "@lingui/core/macro";
import type { MessageDescriptor } from "@lingui/core";
import {
  CopyIcon,
  InfoCircleIcon,
  PencilIcon,
  SessionForkIcon,
  SessionHierarchyIcon,
  ShareIcon,
} from "@pi-desktop/ui/components/icons";
import {
  Box,
  History,
  Keyboard,
  Lightbulb,
  LogIn,
  LogOut,
  Minimize2,
  Plug,
  RotateCw,
  Settings,
  ShieldCheck,
  CopyPlus,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { NewChatIcon } from "@/components/icons";

export type CommandIcon = ComponentType<SVGProps<SVGSVGElement>>;

interface Command {
  icon: CommandIcon;
  name: string;
  description: MessageDescriptor;
  argumentHint?: string;
  thread?: boolean;
  project?: boolean;
}

export const slashCommands: Command[] = [
  { name: "model", icon: Box, description: msg`Choose a model`, argumentHint: "[model]" },
  { name: "thinking", icon: Lightbulb, description: msg`Change reasoning effort`, argumentHint: "[level]" },
  { name: "new", icon: NewChatIcon, description: msg`Start a new chat` },
  { name: "resume", icon: History, description: msg`Find and resume a chat` },
  { name: "name", icon: PencilIcon, description: msg`Rename chat`, argumentHint: "[name]", thread: true },
  { name: "session", icon: InfoCircleIcon, description: msg`Show chat information`, thread: true },
  { name: "tree", icon: SessionHierarchyIcon, description: msg`Navigate the session tree`, thread: true },
  { name: "fork", icon: SessionForkIcon, description: msg`Branch from a previous message`, thread: true },
  { name: "clone", icon: CopyPlus, description: msg`Duplicate the current chat`, thread: true },
  {
    name: "compact",
    icon: Minimize2,
    description: msg`Compact the current context`,
    argumentHint: "[instructions]",
    thread: true,
  },
  { name: "copy", icon: CopyIcon, description: msg`Copy the last assistant reply`, thread: true },
  {
    name: "export",
    icon: ShareIcon,
    description: msg`Export chat`,
    argumentHint: "[html|jsonl|markdown]",
    thread: true,
  },
  { name: "settings", icon: Settings, description: msg`Open settings` },
  { name: "login", icon: LogIn, description: msg`Manage provider sign-in` },
  { name: "logout", icon: LogOut, description: msg`Manage provider credentials` },
  { name: "mcp", icon: Plug, description: msg`Manage MCP servers` },
  { name: "trust", icon: ShieldCheck, description: msg`Manage Pi project trust`, project: true },
  { name: "hotkeys", icon: Keyboard, description: msg`Show keyboard shortcuts` },
  { name: "reload", icon: RotateCw, description: msg`Reload Pi resources` },
];
