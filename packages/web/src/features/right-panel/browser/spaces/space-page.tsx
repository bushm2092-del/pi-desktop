import { Input } from "@pi-desktop/ui/components/input";

export type PageKind = "form" | "reading" | "result" | "blank";
export const titles = { form: "项目申请", reading: "阅读清单", result: "测试结果", blank: "新标签页" };

export function SpacePage({ kind, value, onChange }: {
  kind: PageKind;
  value: string;
  onChange?: (value: string) => void;
}) {
  return <article className="mx-auto w-full max-w-lg rounded-xl border bg-background p-6">
    <h2 className="mb-4 text-base font-semibold">{titles[kind]}</h2>
    {kind === "form" && <label className="grid gap-2 text-sm">项目名称<Input value={value} readOnly={!onChange} onChange={event => onChange?.(event.target.value)} placeholder="填写项目名称" /></label>}
    {kind === "reading" && ["浏览器设计笔记", "交互原型参考", "本周待读文章"].map(title => <p key={title} className="border-t py-2 text-secondary">{title}</p>)}
    {kind === "result" && <p className="text-secondary">✓ 表单提交成功</p>}
  </article>;
}
