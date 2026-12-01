# EvidenceFlow AI

> **证流 AI — 可验证文档智能分析与决策工作台**
>
> 不是替你读文档，而是帮你从资料中找到可信答案。
>
> *From Documents to Evidence. From Evidence to Insight. From Insight to Decision.*

---

## 项目背景

AI 文档助手已经很多了，但它们大多只能"上传 → 总结 → 聊天"。

EvidenceFlow AI 解决的是更深层的问题：
- 资料来源太多，观点不一致时该相信谁？
- AI 给出的回答，依据在哪里？能否验证？
- 多份资料之间的共识和冲突如何系统化地发现？
- 从阅读到决策，中间缺少系统化的分析过程。

## 四项核心创新

### 🔗 Evidence Chain 证据链
每一个 AI 结论都绑定来源文档、页码、原文片段、证据类型和相关程度。用户点击引用编号即可打开证据侧边栏，查看原文依据。

### ⚡ Conflict Radar 观点冲突雷达
选择 2～5 份文档后，系统自动识别观点冲突：数据冲突、定义差异、时间变化等。使用冲突卡片、对比矩阵和证据对照表展示。

### 🌐 Consensus Map 共识地图
识别多份资料之间的共识主题，按共识强度分类（强/中/弱/争议），使用矩阵图和分布图可视化展示。

### 📋 Decision Brief 决策简报
将多文档分析结果转化为结构化决策简报，包含问题定义、关键事实、共识、争议、风险、信息缺口和建议方案。

## 核心功能

- 📄 多格式文档解析（PDF、DOCX、TXT、Markdown）
- 💬 AI 智能问答（引用溯源）
- 🔗 证据链与引用映射
- ⚡ 多文档冲突检测
- 🌐 共识分析可视化
- 📋 结构化决策简报生成
- 🎨 深色/浅色模式
- ⌨️ Command Palette（⌘K）
- 🔒 本地优先隐私保护
- 🎭 Demo 演示模式（无需 API Key）

## 技术架构

| 层级 | 技术 |
|------|------|
| 前端框架 | React 19 + TypeScript |
| 构建工具 | Vite 8 |
| 样式 | Tailwind CSS v4 |
| 状态管理 | Zustand |
| 本地数据库 | Dexie.js + IndexedDB |
| 路由 | React Router 7 |
| 图表 | Recharts |
| 测试 | Vitest + Testing Library |
| 图标 | Lucide React |
| 动画 | Framer Motion |

**为什么选择 IndexedDB 而不是 PostgreSQL/MySQL？**
本项目的核心数据流在浏览器端完成：文件解析 → 分块 → 检索 → AI 调用。IndexedDB 支持本地持久化、离线使用，无需用户注册和服务器存储，天然符合隐私优先的设计原则。

**为什么选择 Mock Provider？**
确保没有 API Key 时仍能完整演示所有功能，降低演示和评审的风险。

## 快速开始

### 环境要求
- Node.js 22.13+（22.x）或 24+；Node 18/20 不满足当前 PDF 解析依赖
- npm 或 pnpm

### 安装与运行

```bash
# 克隆项目
cd evidenceflow-ai

# 安装依赖
npm ci

# 启动开发服务器
npm run dev

# 访问 http://localhost:5173
```

### 命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 生产构建 |
| `npm run test` | 运行测试 |
| `npm run typecheck` | TypeScript 类型检查 |
| `npm run lint` | 代码检查 |
| `npm run preview` | 预览生产构建 |

## Demo 模式

默认启用 Mock Demo Provider，无需配置任何 API Key 即可完整演示所有功能。

1. 打开应用，点击「体验示例工作区」
2. 加载 4 份模拟资料（项目需求、技术方案A/B、风险评估报告）
3. 进入 AI Reader 提问
4. 点击引用编号查看证据来源
5. 查看 Conflict Radar 的 3 个冲突主题
6. 查看 Consensus Map 的 5 个共识主题
7. 生成 Decision Brief

## AI Provider 配置

在 Settings → AI Provider 中配置：

| Provider | 需要 Key | 需要 Base URL |
|----------|----------|---------------|
| Mock Demo | ❌ | ❌ |
| OpenAI Compatible | ✅ | ❌ |
| DeepSeek Compatible | ✅ | ❌ |
| Custom | ✅ | ✅ |

## 隐私设计

- ✅ 所有文档在浏览器本地解析
- ✅ 数据存储在浏览器 IndexedDB
- 远程 AI 会接收问题、对话、文档名和原文片段；部分功能可能发送整篇提取文本，当前不自动匿名化
- API Key 存储在本地，请求时作为认证信息发往配置的服务；导出备份会隐藏密钥
- ✅ 可随时清除所有本地数据

## 项目目录

```
evidenceflow-ai/
├── src/
│   ├── components/     # UI 组件和布局
│   ├── pages/          # 9 个页面
│   ├── services/       # AI、文档、检索、引用、分析服务
│   ├── stores/         # Zustand 状态管理
│   ├── db/             # Dexie.js 数据库
│   ├── data/           # Demo 数据
│   ├── types/          # TypeScript 类型定义
│   ├── lib/            # 工具函数
│   └── __tests__/      # 测试文件
├── deliverables/       # 项目交付物
│   ├── docs/           # 五份核心文档
│   ├── architecture/   # 架构图
│   ├── ai-process/     # AI 辅助开发过程记录
│   ├── screenshots/    # 项目截图
│   ├── presentation/   # 答辩材料
│   └── review/         # 审查报告
└── dist/               # 构建输出
```

## 测试

```bash
# 运行所有测试
npm run test

# TypeScript 类型检查
npm run typecheck

# 构建
npm run build
```

## 提交物

最终提交物在 `deliverables/` 目录：
- 五份核心文档（规格说明、架构设计、审查报告、操作手册、协作文档）
- 架构图（Mermaid 源文件）
- AI 辅助开发过程记录
- 答辩 PPT 内容
- 现场演示脚本
- 代码审查报告
- 测试结果

## 未来规划

- OCR 图片文字识别
- 向量 Embedding 语义检索
- 知识图谱可视化
- PWA 离线支持
- 云端数据同步
- 团队协作功能

---

**EvidenceFlow AI** — From Documents to Evidence. From Evidence to Insight. From Insight to Decision.

### 配置与引用边界

重新打开应用会保留已保存的提供商和模型名称，不会自动替换成其他模型。在线聊天、摘要和比较采用 `[Chunk N]` 片段编号定位引用；只写文档名称时不会猜测原文位置。引用关系默认标为未确定，不生成未经评估的相关性分数；仍需对照原文判断是否支持结论。

自动测试使用模拟响应和临时数据库，不调用真实模型服务；通过测试不代表某个外部模型或 API 密钥已验证可用。

### 来源核验与参考项目

参考 [AnythingLLM 的文档与片段上下文说明](https://docs.anythingllm.com/chatting-with-documents/introduction)，本项目为冲突、共识分析提供明确文档 ID，并对返回来源做本地核验：文档必须唯一匹配，引用必须存在于对应原文片段。重复来源不增加共识覆盖率；覆盖率按有效来源重新计算。无冲突可返回空结果；损坏响应、未知来源或虚构引文会显示错误，不再用篇幅和关键词差异生成替代冲突。决策简报保留每节的片段引用。

这些检查验证来源位置和文本存在性，不能证明模型对原文的理解正确；仍需人工核对结论。演示模式使用示例数据，历史记录不会被自动重新判定。

### 对话与证据保存

切换文档时，较早的加载结果不会覆盖当前选择；在其他文档停留期间完成的回答仍保存到原对话。同一文档有未完成请求时，返回该文档不会开启重叠发送。用户消息写入失败会显示错误并释放发送按钮；回答、结论和证据在同一数据库事务中保存，任一环节失败会整体回滚。证据抽屉也会忽略已过期查询，全文按片段位置排序。

这些行为由临时 IndexedDB、延迟模拟响应和组件交互测试验证，不调用真实 AI 服务。跨浏览器标签页同时修改同一对话的协调尚未实现。

证据链只展示本地已保存的结论：没有数据时显示空状态，读取失败时显示错误并允许重试。示例内容仅通过示例工作区入口载入，不再用示例结论替代空数据或读取错误。

清除对话会同时删除由该对话生成的结论和证据。文档删除与关联清理统一放入数据库事务，失败会回滚；仍保留的跨文档结论会更新证据数量并标为待验证。已经删除的对话不会被迟到的模型回答重新创建。历史对话里的引用文本不自动改写，已删除来源需重新核验。

### 导入、备份与清空

长段落按片段拆分，保留原来的尾部内容；支持 PDF、DOCX、TXT 和 Markdown，旧版二进制 DOC 需要先另存为 DOCX。导入时文档、文本块、工作区关联和日志一并提交，失败会回滚并释放上传按钮；正在解析的占位记录被删除后，迟到的解析结果不会重新写入。

数据导出在同一只读事务中读取，仍会隐藏 API 密钥；导出失败会显示错误。清空操作和默认设置重置在同一事务中完成，失败保留原数据。测试使用临时数据库，不会清空真实浏览器数据；本轮不包含真实模型调用验证。

GitHub 的 Project checks 会在主分支提交和拉取请求中，使用 Node.js 24 与锁定依赖运行测试、代码检查和生产构建。检查通过后保存 `web-dist` 构建产物，保留 7 天；这个工作流只检查和保存产物，不自动改动线上页面。

### 借鉴同类项目：聊天导出与保存反馈

参考 [AnythingLLM 的聊天日志导出](https://docs.anythingllm.com/features/chat-logs)，AI 阅读页左侧新增全部已保存对话的 JSON、CSV 导出：包含角色、时间、文档标识及引用信息，JSON 带格式版本，CSV 使用 UTF-8 BOM、标准引号转义，并处理可能被电子表格当成公式的文本。Markdown 导出仍保留。

参考 [Open WebUI 对聊天导出范围的说明](https://docs.openwebui.com/features/chat-conversations/data-controls/import-export/)，这些文件包含对话与引用文本，不包含原始上传附件，也不包含服务配置或 API 密钥。它们是本项目的数据格式，不宣称可直接导入其他产品；需要原始 PDF/DOCX 时请另外保留。CSV 的公式防护可能增加开头的单引号，需要原样文本时使用 JSON。

设置快速连续修改会顺序保存；保存中和失败状态会在页面顶部显示。失败后恢复最近一次成功保存的值，读取失败不会自动改成其他服务商。仅验证了本地保存和模拟故障，未调用真实模型。
