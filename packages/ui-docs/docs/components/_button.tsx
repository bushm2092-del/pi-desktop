import { Button, type ButtonColor } from "@pi-desktop/ui/components/button";
import { Input } from "@pi-desktop/ui/components/input";
import type { ControlRadius, ControlSize } from "@pi-desktop/ui/lib/control";
import { ChevronRightIcon, MoreIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { Example } from "@ui-docs/example";

const buttonColors: readonly ButtonColor[] = [
  "secondary",
  "primary",
  "danger",
  "success",
  "warning",
  "caution",
  "info",
  "discovery",
];

const sizes: readonly ControlSize[] = ["2xs", "xs", "sm", "md", "lg", "xl"];
const radii: readonly ControlRadius[] = ["sm", "md", "lg", "xl", "full"];

export default function ButtonExample() {
  return (
    <>
      <Example title="基础用法">
        <Button>默认按钮</Button>
        <Button selected>选中状态</Button>
        <Button variant="transparent">透明按钮</Button>
        <Button disabled>禁用状态</Button>
        <Button asChild>
          <a href="/">返回主页</a>
        </Button>
      </Example>
      <Example title="外观变体">
        <Button variant="outline">浏览目录</Button>
        <Menu>
          <MenuTrigger asChild>
            <Button variant="solid" color="primary">
              添加
              <ChevronRightIcon className="rotate-90" />
            </Button>
          </MenuTrigger>
          <MenuContent>
            <MenuItem>关闭</MenuItem>
          </MenuContent>
        </Menu>
        <Button variant="soft">清除所有应用数据</Button>
      </Example>
      <Example title="语义颜色">
        {(["outline", "solid", "soft"] as const).map((variant) => (
          <div key={variant} className="flex w-full flex-col gap-2">
            <h3 className="text-sm text-secondary">{variant}</h3>
            <div className="flex flex-wrap gap-2">
              {buttonColors.map((color) => (
                <Button key={color} variant={variant} color={color}>
                  {color}
                </Button>
              ))}
            </div>
          </div>
        ))}
      </Example>
      <Example title="状态与尺寸">
        <Button variant="outline" selected>
          已选中
        </Button>
        <Button variant="solid" color="primary" disabled>
          已禁用
        </Button>
        <Button variant="soft" color="info" radius="full">
          胶囊
        </Button>
        <Button variant="outline" uniform aria-label="更多操作">
          <MoreIcon />
        </Button>
      </Example>
      <Example title="尺寸（与输入框同高）">
        {sizes.map((size) => (
          <div key={size} className="flex w-full items-center gap-2">
            <span className="w-8 text-sm text-secondary">{size}</span>
            <Button size={size}>默认</Button>
            <Button size={size} variant="outline">
              描边
            </Button>
            <Button size={size} variant="solid" color="primary">
              主要
            </Button>
            <Input size={size} className="w-40" placeholder="输入框" />
          </div>
        ))}
      </Example>
      <Example title="圆角">
        {radii.map((radius) => (
          <Button key={radius} radius={radius} variant="outline">
            {radius}
          </Button>
        ))}
      </Example>
    </>
  );
}
