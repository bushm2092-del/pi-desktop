export const markdownSample = `# 📚 Markdown 语法展台

沿用刚才的阅读计划：**60 分钟**，每页 **2 分钟**，目标 **30 页**。下面用这组数据展示 CommonMark 的核心语法，以及 GFM、GitHub、Pandoc 和 Obsidian 的常见扩展。公式、图表、脚注和折叠区的显示效果取决于当前渲染器。 [CommonMark 规范](https://spec.commonmark.org/0.31.2/) · [GFM 规范](https://github.github.com/gfm/)

## 1. 标题、段落与换行

标题可以用 \`#\` 写出六级，也可以用下划线式写法表示一级和二级标题。段落之间留一个空行。段落内部，普通换行是**软换行**，行尾加两个空格或一个反斜杠可产生**硬换行**。 [CommonMark 块级语法](https://spec.commonmark.org/0.31.2/#leaf-blocks) · [换行规则](https://spec.commonmark.org/0.31.2/#hard-line-breaks)

\`\`\`markdown
# 一级标题
## 二级标题
### 三级标题
#### 四级标题
##### 五级标题
###### 六级标题

下划线式一级标题
================

下划线式二级标题
----------------

这两行之间是
普通换行。

这一行末尾有反斜杠\\
所以这里会另起一行。

第二段和上一段之间有一个空行。
\`\`\`

下面的分隔线用 \`---\` 写成。\`***\` 和 \`___\` 也可以。

---

## 2. 行内格式、转义与实体

| 写法 | 源码 | 效果 |
| :--- | :--- | :--- |
| 粗体 | \`**30 页**\` 或 \`__30 页__\` | **30 页** |
| 斜体 | \`*慢读*\` 或 \`_慢读_\` | *慢读* |
| 粗斜体 | \`***重点段落***\` | ***重点段落*** |
| 嵌套强调 | \`**读完后 _合上书_ 再复述**\` | **读完后 *合上书* 再复述** |
| 删除线 | \`~~读完整本书~~\` | ~~读完整本书~~ |
| 行内代码 | \`\` \`pages\` \`\` | \`pages\` |
| 代码含反引号 | \`\`\` \`\` \`pages\` \`\` \`\`\` | \`\` \`pages\` \`\` |
| 反斜杠转义 | \`\\*保留星号\\*\` | \\*保留星号\\* |
| 命名实体 | \`&copy;\` | © |
| 数字实体 | \`&#9733;\` 或 \`&#x2605;\` | ★ |
| 表格内的竖线 | \`A \\| B\` | A \\| B |
| Unicode 表情 | \`📚\` | 📚 |

GFM 表格用 \`:---\`、\`:---:\`、\`---:\` 指定左对齐、居中和右对齐。 [GFM 表格语法](https://github.github.com/gfm/#tables-extension-)

| 阶段 | 完成状态 | 用时 |
| :--- | :---: | ---: |
| 预读 | ✓ | 5 分钟 |
| 阅读 | 进行中 | 60 分钟 |
| 回顾 | 待完成 | 10 分钟 |
| **合计** |  | **75 分钟** |

## 3. 引用、列表与任务

> 读前先写下一个想找答案的问题。
> 
> > 如果书里没有直接回答，就记下最接近的段落。
> 
> - 引用块里也能放列表。
> - 每层引用加一个 >。

**有序列表可以从指定数字开始**

3. 阅读第 1–15 页。
4. 阅读第 16–30 页。
   - 标记一个观点。
   - 记下对应页码。

**任务列表**

- [x] 选好起止页
- [ ] 读完目标页数
  - [ ] 找到一段值得重读的文字
  - [ ] 用三句话复述它

\`\`\`markdown
- 无序条目也可以用加号或星号作为标记
+ 这是用加号写的条目

* 这是用星号写的条目

3) 有序列表也可以使用右括号
4) 这是下一项

- [x] 已完成
- [ ] 待完成
\`\`\`

## 4. 链接、锚点与图片

这是一个[行内链接](https://spec.commonmark.org/0.31.2/)，这是一个[引用式链接][commonmark-demo]，而尖括号中的地址会生成自动链接：[https://github.github.com/gfm/](https://github.github.com/gfm/)。

![一摞彩色书籍](https://github.githubassets.com/images/icons/emoji/unicode/1f4da.png "周末阅读")

\`\`\`markdown
[行内链接](https://spec.commonmark.org/0.31.2/ "可选标题")
[完整引用式链接][规范]
[规范][]
[规范]

[规范]: https://spec.commonmark.org/0.31.2/ "CommonMark"

<https://example.com>
<reader@example.com>
https://example.com

[相对路径](./notes/reading.md)
[跳到章节](#reading)
[跳到另一文件的章节](./notes/reading.md#summary)

![一摞彩色书籍](https://github.githubassets.com/images/icons/emoji/unicode/1f4da.png "周末阅读")
![一摞彩色书籍][书籍图片]

[书籍图片]: https://github.githubassets.com/images/icons/emoji/unicode/1f4da.png
\`\`\`

裸 URL 的自动识别和标题锚点的生成规则取决于平台。图片方括号内的文字是替代文本。 [CommonMark 链接与图片](https://spec.commonmark.org/0.31.2/#links) · [GitHub 链接与锚点](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#section-links)

## 5. 代码块与语法高亮

\`\`\`python
from math import floor

minutes = 60
minutes_per_page = 2
pages = floor(minutes / minutes_per_page)

print(f"预计读完 {pages} 页")
\`\`\`

\`\`\`diff
- 每页用时：3 分钟，预计读 20 页
+ 每页用时：2 分钟，预计读 30 页
\`\`\`

围栏可以用反引号或波浪号。还可以省略语言标识，或者用四个空格缩进形成代码块。展示带有三反引号的 Markdown 源码时，外层围栏可以用四个反引号。 [CommonMark 代码块](https://spec.commonmark.org/0.31.2/#fenced-code-blocks)

\`\`\`\`markdown
\`\`\`python
print("反引号围栏")
\`\`\`

~~~text
波浪号围栏
~~~

\`\`\`
省略语言标识的围栏
\`\`\`

    四个空格缩进的代码块
\`\`\`\`

## 6. 脚注、提示框与折叠区

阅读页数按整页估算。[^reading-estimate]

> [!NOTE]  
> 计划表中的 60 分钟只计算阅读时间。

> [!TIP]  
> 复述卡住时，回到原文找出支撑那个观点的一句话。

GitHub 提示框有 \`NOTE\`、\`TIP\`、\`IMPORTANT\`、\`WARNING\`、\`CAUTION\` 五种。脚注在正文用 \`[^标签]\` 引用，在文档中用 \`[^标签]: 脚注内容\` 定义。 [GitHub 脚注与提示框](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#footnotes)

<details>
<summary>展开阅读笔记模板</summary>

- **页码** \`第 __ 页\`
- **作者的观点** 用一句话概括。
- **我的复述** 合上书，用自己的话讲一遍。
- **剩下的问题** 记下一个还没想清楚的地方。

</details>

\`\`\`markdown
<details>
<summary>展开阅读笔记模板</summary>

这里可以写 **Markdown**。

</details>

<!-- 这段注释留在源码中。 -->
<kbd>⌘</kbd> + <kbd>F</kbd>
H<sub>2</sub>O 和 x<sup>2</sup>
<mark>高亮文本</mark>
第一行<br>第二行
\`\`\`

\`<details open>\` 可设为默认展开。可用的 HTML 标签取决于平台。 [GitHub 折叠区](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/organizing-information-with-collapsed-sections)

## 7. 数学公式与 Mermaid

行内写法 \`$60 \\div 2 = 30$\` → $60 \\div 2 = 30$。独立公式用 \`$$\` 包围，GitHub 也支持 \`math\` 围栏。 [GitHub 数学公式](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/writing-mathematical-expressions)

$$
\\text{预计页数}
= \\left\\lfloor \\frac{\\text{可用分钟数}}{\\text{每页分钟数}} \\right\\rfloor
= \\left\\lfloor \\frac{60}{2} \\right\\rfloor
= 30
$$

下面用 \`mermaid\` 围栏描述阅读流程。 [GitHub Mermaid 文档](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams)

\`\`\`mermaid
flowchart LR
    A["设定 30 页目标"] --> B["开始阅读"]
    B --> C{"读到目标页了吗？"}
    C -->|是| D["复述一个观点"]
    C -->|否| E["标记进度，下次继续"]
\`\`\`

## 8. 其他方言常见写法

| 平台 | 功能 | 示例源码 |
| :--- | :--- | :--- |
| GitHub | 表情短码 | \`:books:\` |
| Obsidian | 双链 | \`[[周末阅读]]\` |
| Obsidian | 嵌入笔记或附件 | \`![[封面.png]]\` |
| Obsidian | 高亮 | \`==需要回看的段落==\` |
| Obsidian | 内部注释 | \`%%编辑备注%%\` |
| Pandoc | 上下标 | \`x^2^\`、\`H~2~O\` |
| Pandoc | 标题属性 | \`## 阅读计划 {#reading-plan}\` |
| Pandoc | 行内脚注 | \`^[脚注内容]\` |
| Pandoc | 文献引用 | \`[@reading2026, p. 30]\` |

Pandoc 还支持 YAML 元数据、定义列表和围栏容器。下面把三种写法放在同一份文档中。 [Pandoc 手册](https://pandoc.org/MANUAL.html#pandocs-markdown) · [Obsidian 格式语法](https://help.obsidian.md/syntax) · [GitHub 表情短码](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#using-emojis)

\`\`\`markdown
---
title: 周末阅读计划
lang: zh-CN
tags: [阅读, 笔记]
---

精读
:  逐段理解内容并写下自己的复述。

略读
:  浏览标题、摘要和段落首句，掌握大意。

::: {.reading-summary}
本次目标是读 30 页，记录一个值得回看的观点。
:::
\`\`\`

[^reading-estimate]: 例如，45 分钟、每页 2 分钟可以完整读完 22 页，余下 1 分钟。
`;
