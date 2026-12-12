import { useState } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import { Input } from "@pi-desktop/ui/components/input";
import { SpacePage, titles, type PageKind } from "./space-page";

type Owner = "user" | "agent" | "agentDelegatedToUser";
interface Space {
  name: string; owner: Owner; done: boolean; pages: PageKind[]; active: number; value: string;
}
function space(name: string, owner: Owner, page: PageKind, done = false): Space {
  return { name, owner, pages: [page], done, active: 0, value: "" };
}

export function SpacePreview() {
  const [spaces, setSpaces] = useState(() => [
    space("日常浏览", "user", "reading"), space("本地表单自动化演示", "agent", "form"), space("浏览器自动化测试", "user", "result", true),
  ]);
  const [selected, select] = useState<number | null>(null);
  const [name, rename] = useState<string | null>(null);
  const current = selected === null ? undefined : spaces[selected];
  function update(patch: Partial<Space>) {
    setSpaces(items => items.map((s, index) => index === selected ? { ...s, ...patch } : s));
  }
  if (current) {
    const agent = current.owner === "agent";
    return <section className="flex h-full flex-col overflow-auto bg-surface-under">
      <header className="flex flex-wrap items-center gap-2 border-b p-3">
        <Button size="sm" onClick={() => select(null)}>‹ 空间总览</Button><strong>{current.name}</strong>
        <span className="ml-auto text-xs text-secondary">{agent ? "Agent 操作中" : "由你操作"}</span>
        <Button size="sm" onClick={() => update({ owner: agent ? "agentDelegatedToUser" : "agent", done: false })}>{agent ? "接管" : current.owner === "user" ? "交给 Agent" : "交还给 Agent"}</Button>
        {agent && <Button size="sm" onClick={() => { update({ owner: "user", done: true }); select(null); }}>完成并保留</Button>}
      </header>
      <nav className="flex flex-wrap gap-1 border-b p-2">{current.pages.map((kind, i) => <Button key={i} size="sm" aria-pressed={i === current.active} variant={i === current.active ? "outline" : "ghost"} onClick={() => update({ active: i })}>{titles[kind]}</Button>)}
        <Button size="sm" variant="ghost" aria-label="新建标签页" onClick={() => update({ pages: [...current.pages, "blank"], active: current.pages.length })}>＋</Button></nav>
      <div className="p-5"><SpacePage kind={current.pages[current.active]!} value={current.value} onChange={agent ? undefined : value => update({ value })} /></div>
    </section>;
  }
  return <section className="h-full overflow-auto bg-surface-under p-5">
    <header className="mb-6 flex items-center justify-between"><strong>浏览空间 · {spaces.length}</strong><span className="text-xs text-secondary">交互预览</span></header>
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-4">{spaces.map((s,i) => <div key={i} className="relative">
      <div aria-hidden="true" inert className="relative h-28 overflow-hidden rounded-xl border bg-background"><div className="pointer-events-none absolute left-0 top-4 w-[200%] origin-top-left scale-50 px-5"><SpacePage kind={s.pages[s.active]!} value={s.value} /></div></div>
      <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs"><strong>{s.name}</strong><span className="text-secondary">{s.done ? "已完成" : s.owner === "agent" ? "Agent 操作中" : "由你操作"}</span></div>
      <Button variant="ghost" aria-label={s.name} className="absolute inset-0 h-full w-full hover:bg-transparent" onClick={() => select(i)} />
    </div>)}{name === null ? <Button variant="outline" className="h-28 rounded-xl border-dashed text-xl" aria-label="新建空间" onClick={() => rename("")}>＋</Button> :
      <form className="grid content-center gap-2" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; setSpaces([...spaces, space(name.trim(), "user", "blank")]); rename(null); }}><Input autoFocus aria-label="空间名称" placeholder="空间名称" value={name} onChange={e => rename(e.target.value)} /><div className="flex gap-1"><Button size="sm" type="submit">创建</Button><Button size="sm" type="button" variant="ghost" onClick={() => rename(null)}>取消</Button></div></form>}</div>
  </section>;
}
