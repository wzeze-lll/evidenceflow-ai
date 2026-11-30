import{o as e}from"./database-C0oyyQfX.js";import{a as t}from"./index-BT743flc.js";var n=[`support`,`complement`];function r(t,r,i){if(t.length===0||r.length===0)return[];let a=[];for(let o=0;o<Math.min(i,t.length);o++){let i=t[o%t.length],s=r.find(e=>e.id===i.documentId)||r[0];a.push({id:e(),chunkId:i.id,documentId:i.documentId,documentName:s.fileName,text:i.content.slice(0,200),pageNumber:i.pageNumber,sectionTitle:i.sectionTitle,relation:n[o%2],relevanceScore:.9-o*.05})}return a}var i=class{name=`Mock Demo Provider`;id=`mock`;warningMessage;constructor(e){this.warningMessage=e}async testConnection(){return await new Promise(e=>setTimeout(e,300+Math.random()*400)),{ok:!0,message:`Mock provider is always available`,latencyMs:350}}async chat(e,t){await new Promise(e=>setTimeout(e,300+Math.random()*400));let n=t?.chunks||[],i=t?.documents||[],a=e.filter(e=>e.role===`user`).pop()?.content||``,o=[`你好`,`nihao`,`hello`,`hi`,`嗨`,`在吗`,`你是谁`,`你能做什么`,`介绍一下自己`,`怎么用`,`帮助`,`help`],s=a.toLowerCase().replace(/[\s,，。.！!？?]/g,``);if((o.some(e=>s===e.toLowerCase().replace(/[\s,，。.！!？?]/g,``))||s===``)&&i.length>0)return{content:`你好！我是证流 AI 文档助手。\n\n当前已加载 ${i.length} 份文档：${i.map(e=>`《${e.fileName}》`).join(`、`)}\n\n你可以直接问我文档相关的问题，比如："总结一下这些文档的主要内容"、"这几份文档有什么共同点"、"文档中有哪些不同的观点"\n\n注意：当前是 Mock 演示模式，回答基于本地分析。在设置中配置 DeepSeek API Key 可获得更智能的 AI 分析。`,citations:[]};if(n.length===0)return{content:`我在当前文档中没有找到与"${a.slice(0,50)}"直接相关的内容。请尝试上传更多文档，或换个方式提问。`,citations:[]};let c=r(n,i,Math.min(5,n.length)),l=[...new Set(n.map(e=>i.find(t=>t.id===e.documentId)?.fileName||`未知`))].join(`、`),u=a.replace(/[?？,，。.！!]/g,``).split(/\s+/).filter(e=>e.length>1),d=[];for(let e of n.slice(0,4)){let t=i.find(t=>t.id===e.documentId),n=e.content.split(/[。.！!？?\n]/).filter(e=>e.trim().length>5),r=n.filter(e=>u.some(t=>e.includes(t)));r.length>0?d.push(`来自《${t?.fileName||`未知`}》${e.pageNumber?`第${e.pageNumber}页`:``}：${r[0].trim()}`):n.length>0&&d.push(`来自《${t?.fileName||`未知`}》${e.pageNumber?`第${e.pageNumber}页`:``}：${n[0].trim()}`)}let f=`分析范围：${i.length} 份文档（${l}），共 ${n.length} 个文本片段。\n\n`,p=d.length>0?`根据文档内容提取的关键信息：\n\n${d.map((e,t)=>`${t+1}. ${e}`).join(`

`)}\n\n`:`文档内容摘要：

`+n.slice(0,3).map((e,t)=>{let n=i.find(t=>t.id===e.documentId);return`${t+1}. [《${n?.fileName||`未知`}》] ${e.content.slice(0,200)}...`}).join(`

`)+`

`,m=``;return m=i.length>=2?`跨文档分析：

这些文档从不同角度涉及了相关问题。上方引用展示了各文档的关键观点。请注意对比不同文档之间的异同，点击引用编号可查看原文出处。`:`分析说明：

以上内容根据文档原文提取。点击引用编号可跳转到出处原文进行验证。这是本地 Mock 分析结果，配置 DeepSeek API 可获得更深度的 AI 分析。`,{content:`关于"${a.slice(0,80)}"\n\n${f}${p}${m}`,citations:c}}async streamChat(e,t,n){let r=await this.chat(e,t);if(n){let e=r.content.split(` `);for(let t=0;t<e.length;t++)n(e[t]+(t<e.length-1?` `:``)),await new Promise(e=>setTimeout(e,30))}return r}async summarize(e,t,n){await new Promise(e=>setTimeout(e,600+Math.random()*600));let i=r(t.slice(0,3),[e],3);return{content:`**${{quick:`Quick Summary`,standard:`Standard Summary`,deep:`Deep Analysis`,exam:`Exam Review`,requirement:`Requirements Summary`,meeting:`Meeting Minutes`}[n]||`Summary`} of "${e.fileName}"**

**One-sentence Summary:**
This document covers key information related to ${e.tags.join(`, `)||`various topics`}.

**Core Points:**
${t.slice(0,5).map((e,t)=>`${t+1}. ${e.content.slice(0,120)}...`).join(`
`)}

**Key Data:**
- Document: ${e.wordCount} words, ${e.pageCount} pages
- Topics: ${e.keywords.slice(0,5).join(`, `)}`,citations:i}}async compareDocuments(e,t){await new Promise(e=>setTimeout(e,800+Math.random()*1e3));let n=t.flat(),i=r(n,e,Math.min(5,n.length));return{content:`**Multi-Document Comparison**
Comparing ${e.length} documents:
${e.map(e=>`- ${e.fileName} (${e.wordCount} words, ${e.pageCount} pages)`).join(`
`)}

**Common Keywords:**
${e.flatMap(e=>e.keywords).filter((e,t,n)=>n.indexOf(e)===t).slice(0,5).map((e,t)=>`${t+1}. ${e}`).join(`
`)}

**Analysis:** The documents share common ground in their objectives but differ in implementation details and assumptions.`,citations:i}}async detectConflicts(t,n,r){return await new Promise(e=>setTimeout(e,1e3+Math.random()*1200)),n.length>=2?[{id:e(),topic:`实施时间线`,level:`high`,type:`data`,documents:n.slice(0,2).map((e,t)=>({documentId:e.id,documentName:e.fileName,viewpoint:t===0?`预估需要14周完成`:`预估需要12周完成`,evidence:r.filter(t=>t.documentId===e.id).slice(0,1).map(e=>e.content.slice(0,150)).join(` `),pageNumber:r.find(t=>t.documentId===e.id)?.pageNumber})),aiAnalysis:`两份文档给出了不同的时间线估计。"${n[0].fileName}"建议更长的周期，而"${n[1].fileName}"提出了更短的排期。这个差异值得进一步调查，以了解背后的假设条件。`,suggestedVerification:`请对比详细的工作分解结构，并核实关于团队产能和项目范围的假设条件。`,createdAt:new Date().toISOString()},{id:e(),topic:`技术架构方案`,level:`medium`,type:`methodology`,documents:n.slice(0,2).map((e,t)=>({documentId:e.id,documentName:e.fileName,viewpoint:t===0?`全栈方案，采用传统后端和数据库`:`轻量级前端配合边缘计算`,evidence:`两份方案的架构选择存在差异。`,pageNumber:1})),aiAnalysis:`两份文档的底层架构思路存在显著差异。这是一个战略性的决策点，将直接影响开发成本、维护复杂度和未来的可扩展性。`,suggestedVerification:`请根据具体项目需求，评估两种架构方案：数据持久化需求、离线能力、可扩展性要求及团队技术储备。`,createdAt:new Date().toISOString()}]:[]}async generateConsensusTopics(t,n,r){return await new Promise(e=>setTimeout(e,800+Math.random()*1e3)),n.length>=2?[{id:e(),topic:`前端技术选型`,level:`strong`,description:`两份文档均同意使用 React 作为主要前端框架，表明团队在前端技术栈上已达成一致。`,supportingDocuments:n.slice(0,2).map(e=>({documentId:e.id,documentName:e.fileName,excerpt:`使用 React 作为前端框架来构建用户界面。`})),opposingDocuments:[],coveragePercentage:50},{id:e(),topic:`隐私优先设计`,level:`moderate`,description:`多份文档均强调了本地文档处理和隐私保护的重要性。`,supportingDocuments:n.slice(0,2).map(e=>({documentId:e.id,documentName:e.fileName,excerpt:`强调了本地文档处理和数据隐私的必要性。`})),opposingDocuments:[],coveragePercentage:50}]:[]}async generateDecisionBrief(t,n,i){await new Promise(e=>setTimeout(e,1200+Math.random()*1500));let a=r(i.slice(0,3),n,3);return{id:e(),projectId:t.projectId,title:t.title,target:t.target,audience:t.audience,detail:t.detail,sections:[{id:e(),title:`一、问题定义`,content:`本决策简报分析了 ${n.length} 份文档，为以下决策提供支持：${t.title}。分析内容包括关键事实、共识与分歧领域，并给出基于证据的建议。`,citations:a,order:1},{id:e(),title:`二、关键事实`,content:n.map((e,t)=>`${t+1}. ${e.fileName}：${e.summary||`暂无摘要`}`).join(`

`),citations:[],order:2},{id:e(),title:`三、建议`,content:`基于文档分析，提出以下建议。配置生产级 AI 模型（如 DeepSeek）可获得更详细、更贴合文档内容的具体建议。`,citations:[],order:3},{id:e(),title:`四、后续步骤`,content:`1. 与利益相关方共同审视关键发现
2. 在原始文档中核实关键数据点
3. 补充已识别出的信息缺口
4. 安排后续分析会议以解决未决问题`,citations:[],order:4}],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}}};function a(e){let t;try{t=JSON.parse(e.trim().replace(/^```(?:json)?\s*/i,``).replace(/\s*```$/,``))}catch{throw Error(`AI 返回格式无效，请重试；未生成替代分析结果。`)}if(!Array.isArray(t))throw Error(`AI 返回的分析结果必须是数组，请重试。`);return t}function o(e){if(!e||typeof e!=`object`||Array.isArray(e))throw Error(`AI 分析条目格式无效，请重试。`);return e}function s(e){if(typeof e!=`string`||!e.trim())throw Error(`AI 分析缺少必要文本，请重试。`);return e}function c(e,t){if(!t.includes(e))throw Error(`AI 返回了未知的分析类别，请重试。`);return e}function l(e,t,n,r){let i=s(e).trim(),a=n.filter(e=>e.id===i),o=a.length?a:n.filter(e=>e.fileName.trim().toLowerCase()===i.toLowerCase());if(o.length!==1)throw Error(`AI 引用的文档不存在或名称不唯一，请重试。`);let c=o[0],l=e=>e.replace(/\s+/g,` `).trim(),u=l(s(t));if(!r.some(e=>e.documentId===c.id&&l(e.content).includes(u)))throw Error(`AI 引用未在对应原文中找到，请重试并核对文档。`);return c}var u=class{name;id;config;constructor(e,t,n){this.config=e,this.name=t,this.id=n}async testConnection(){let e=Date.now();try{let t=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`user`,content:`Hello, respond with just 'ok'.`}],max_tokens:10})}),n=Date.now()-e;if(!t.ok){let e=await t.text();return{ok:!1,message:`HTTP ${t.status}: ${e.slice(0,200)}`,latencyMs:n}}return{ok:!0,message:`Connected (${n}ms)`,latencyMs:n}}catch(t){return{ok:!1,message:t instanceof Error?t.message:`Connection failed`,latencyMs:Date.now()-e}}}async chat(e,t){let n=[{role:`system`,content:this.buildSystemPrompt(t)},...e.map(e=>({role:e.role,content:e.content}))],r=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:n,temperature:.3,max_tokens:4096})});if(!r.ok){let e=await r.text();throw Error(`AI API error (${r.status}): ${e.slice(0,300)}`)}let i=(await r.json()).choices?.[0]?.message?.content||`No response from AI.`;return{content:i,citations:this.parseCitations(i,t)}}async streamChat(e,t,n){let r=[{role:`system`,content:this.buildSystemPrompt(t)},...e.map(e=>({role:e.role,content:e.content}))],i=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:r,temperature:.3,max_tokens:4096,stream:!0})});if(!i.ok){let e=await i.text();throw Error(`AI API error (${i.status}): ${e.slice(0,300)}`)}let a=i.body?.getReader(),o=new TextDecoder,s=``,c=``;if(a){for(;;){let{done:e,value:t}=await a.read();if(e)break;let r=o.decode(t,{stream:!0});c+=r;let i=c.split(`
`);c=i.pop()||``;for(let e of i){let t=e.trim();if(!t.startsWith(`data: `))continue;let r=t.slice(6);if(r!==`[DONE]`)try{let e=JSON.parse(r).choices?.[0]?.delta?.content||``;s+=e,n&&n(e)}catch{}}}if(c.trim()){let e=c.trim();if(e.startsWith(`data: `)&&e.slice(6)!==`[DONE]`)try{let t=JSON.parse(e.slice(6)).choices?.[0]?.delta?.content||``;s+=t,n&&n(t)}catch{}}}let l=this.parseCitations(s,t);return{content:s,citations:l}}async summarize(e,t,n){let r=t.map((e,t)=>`[Chunk ${t+1}] ${e.content}`).join(`

`),i=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`system`,content:`你是一个文档分析师。请提供一份${n}摘要，包括关键要点、重要数据和建议行动。引用具体原文时必须使用 [Chunk N]，N 对应提供的片段编号；没有依据时不要生成引用。`},{role:`user`,content:`文档：${e.fileName}\n\n内容：\n${r}\n\n请提供一份${n}摘要。`}],temperature:.3,max_tokens:2048})});if(!i.ok)throw Error(`Summarization failed: ${i.status}`);let a=(await i.json()).choices?.[0]?.message?.content||``;return{content:a,citations:this.parseCitations(a,{chunks:t,documents:[e]})}}async compareDocuments(e,t){let n=t.flat(),r=n.map((t,n)=>{let r=e.find(e=>e.id===t.documentId);return`[Chunk ${n+1}] ${r?.fileName||`未知文档`}\n${t.content}`}).join(`

`),i=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`system`,content:`你是一个文档分析师。比较多份文档，找出相似之处、差异、共同主题和独特观点。引用具体原文必须使用 [Chunk N]，没有依据时不要生成引用。`},{role:`user`,content:`请比较多份文档：\n\n${r}`}],temperature:.3,max_tokens:4096})});if(!i.ok)throw Error(`Comparison failed: ${i.status}`);let a=(await i.json()).choices?.[0]?.message?.content||``;return{content:a,citations:this.parseCitations(a,{chunks:n,documents:e})}}async detectConflicts(t,n,r){let i=new Map;for(let e of r){let t=n.find(t=>t.id===e.documentId);t&&(i.has(t.id)||i.set(t.id,{name:t.fileName,texts:[]}),i.get(t.id).texts.push(e.content.slice(0,500)))}let u=Array.from(i.entries()).map(([e,t])=>`【${t.name}】文档 ID: ${e}\n${t.texts.join(`
`)}`).join(`

========

`),d=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`system`,content:`你是一个专业的文档分析专家。你的任务是找出多份文档之间的所有差异和潜在冲突。

只报告原文能够支持的实质冲突。篇幅、关键词覆盖或表达方式不同不等于冲突。
每个冲突必须引用至少两份文档的连续原文，documentRef 使用所提供的文档 ID。
没有可靠冲突时返回空数组 []，不得为了凑数量编造差异。

返回 JSON 数组（不要markdown代码块）：
[
  {
    "topic": "冲突主题（中文）",
    "level": "high" | "medium" | "low",
    "type": "data" | "definition" | "opinion" | "timeline" | "methodology",
    "documents": [
      {
        "documentRef": "文档 ID",
        "viewpoint": "该文档的观点（中文）",
        "evidence": "原文引用"
      }
    ],
    "aiAnalysis": "差异分析和影响（中文）",
    "suggestedVerification": "验证建议（中文）"
  }
]

只返回有原文依据的结果，没有冲突就返回 []。`},{role:`user`,content:`请分析以下 ${n.length} 份文档之间的所有差异和冲突：\n\n${u}\n\n找出所有差异点，返回 JSON 数组。`}],temperature:.3,max_tokens:4096})});if(!d.ok)throw Error(`Conflict detection failed: ${d.status}`);return a(s((await d.json()).choices?.[0]?.message?.content)).map(t=>{let i=o(t);if(!Array.isArray(i.documents))throw Error(`AI 冲突结果缺少来源文档，请重试。`);let a=i.documents.map(e=>{let t=o(e),i=l(t.documentRef,t.evidence,n,r);return{documentId:i.id,documentName:i.fileName,viewpoint:s(t.viewpoint),evidence:s(t.evidence)}}),u=new Map(a.map(e=>[e.documentId,e]));if(u.size<2)throw Error(`AI 冲突结果不足两份有效来源，请重试。`);return{id:e(),createdAt:new Date().toISOString(),topic:s(i.topic),level:c(i.level,[`high`,`medium`,`low`]),type:c(i.type,[`data`,`definition`,`opinion`,`timeline`,`methodology`]),documents:[...u.values()],aiAnalysis:s(i.aiAnalysis),suggestedVerification:s(i.suggestedVerification)}})}async generateConsensusTopics(t,n,r){let i=r.map((e,t)=>{let r=n.find(t=>t.id===e.documentId);return`[Chunk ${t+1}] From "${r?.fileName}" (document ID: ${e.documentId}):\n${e.content}`}).join(`

---

`),u=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`system`,content:`你是文档共识分析器。找出多份文档之间达成共识的主题。

返回 JSON 数组：
[
  {
    "topic": "共识主题（中文）",
    "level": "strong" | "moderate" | "weak" | "contested",
    "description": "共识描述（中文）",
    "supportingDocuments": [
      {"documentRef": "文档 ID", "excerpt": "连续原文引用"}
    ],
    "opposingDocuments": [],
    "coveragePercentage": 75
  }
]

只返回 JSON 数组。所有内容用中文。documentRef 必须使用文档 ID；excerpt 必须逐字引用提供的原文。没有至少两份文档依据的主题时返回 []。`},{role:`user`,content:`分析以下文档片段的共识：\n\n${i}\n\n返回 JSON 数组。`}],temperature:.2,max_tokens:4096})});if(!u.ok)throw Error(`Consensus analysis failed: ${u.status}`);return a(s((await u.json()).choices?.[0]?.message?.content)).map(t=>{let i=o(t),a=e=>{if(!Array.isArray(e))throw Error(`AI 共识结果缺少来源列表，请重试。`);let t=e.map(e=>{let t=o(e),i=l(t.documentRef,t.excerpt,n,r);return{documentId:i.id,documentName:i.fileName,excerpt:s(t.excerpt)}});return[...new Map(t.map(e=>[e.documentId,e])).values()]},u=a(i.supportingDocuments),d=a(i.opposingDocuments??[]),f=new Set([...u,...d].map(e=>e.documentId));if(!u.length||f.size<2||f.size!==u.length+d.length)throw Error(`AI 共识来源不足或立场重复，请重试。`);return{id:e(),topic:s(i.topic),description:s(i.description),level:c(i.level,[`strong`,`moderate`,`weak`,`contested`]),supportingDocuments:u,opposingDocuments:d,coveragePercentage:Math.round(100*u.length/new Set(n.map(e=>e.id)).size)}})}async generateDecisionBrief(t,n,r){let i=r.map((e,t)=>{let r=n.find(t=>t.id===e.documentId);return`[Chunk ${t+1}] From "${r?.fileName}" (document ID: ${e.documentId}):\n${e.content}`}).join(`

---

`),a=await fetch(`${this.config.baseUrl}/chat/completions`,{method:`POST`,headers:{"Content-Type":`application/json`,Authorization:`Bearer ${this.config.apiKey}`},body:JSON.stringify({model:this.config.model,messages:[{role:`system`,content:`你是决策简报生成器。根据文档分析生成结构化中文决策简报。

返回 JSON 对象：
{
  "sections": [
    {"title": "一、问题定义", "content": "...", "order": 1},
    {"title": "二、关键事实", "content": "...", "order": 2},
    {"title": "三、主要共识", "content": "...", "order": 3},
    {"title": "四、核心争议", "content": "...", "order": 4},
    {"title": "五、方案比较", "content": "...", "order": 5},
    {"title": "六、风险评估", "content": "...", "order": 6},
    {"title": "七、信息缺口", "content": "...", "order": 7},
    {"title": "八、建议方案", "content": "...", "order": 8},
    {"title": "九、下一步行动", "content": "...", "order": 9}
  ]
}

所有内容必须用中文写。每节 50-200 字。引用来源时标注 [Chunk N]。`},{role:`user`,content:`请生成决策简报，标题："${t.title}"。\n\n文档内容：\n${i}`}],temperature:.3,max_tokens:4096})});if(!a.ok)throw Error(`Brief generation failed: ${a.status}`);let o=(await a.json()).choices?.[0]?.message?.content||`{}`;try{let i=o.replace(/```json\n?/g,``).replace(/```\n?/g,``).trim(),a=JSON.parse(i);return{id:e(),projectId:t.projectId,title:t.title,target:t.target,audience:t.audience,detail:t.detail,sections:(a.sections||[]).map(t=>({id:e(),title:String(t.title||``),content:String(t.content||``),citations:this.parseCitations(String(t.content||``),{chunks:r,documents:n}),order:Number(t.order||0)})),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}}catch{return{id:e(),projectId:t.projectId,title:t.title,target:t.target,audience:t.audience,detail:t.detail,sections:[{id:e(),title:`I. Analysis`,content:o.slice(0,2e3),citations:[],order:1}],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}}}buildSystemPrompt(e){let t=`你是一个智能文档分析助手。基于提供的文档内容回答用户问题。

原则：
1. 引用具体原文时必须使用 [Chunk N]，N 对应提供的片段编号；没有依据时不要生成引用。文档名称不能代替片段编号。
2. 诚实说明文档中有和没有的内容
3. 多份文档分歧时客观指出
4. 区分事实和分析推断
5. 信息缺失时明确告知
6. 用中文回答
7. 禁止使用 Markdown 格式（不用**加粗**、不用表格、不用分隔线、不用标题、不用Emoji）。用自然的段落文字。

`;if(e?.chunks&&e.chunks.length>0){t+=`
--- 参考文档内容 ---
`;for(let n=0;n<e.chunks.length;n++){let r=e.chunks[n],i=e.documents?.find(e=>e.id===r.documentId);t+=`\n[Chunk ${n+1}] 【${i?.fileName||`未知文档`}】`,r.pageNumber&&(t+=` 第${r.pageNumber}页`),r.sectionTitle&&(t+=` ${r.sectionTitle}`),t+=`:\n${r.content}\n`}}return t}parseCitations(t,n){if(!n?.chunks||n.chunks.length===0)return[];let r=[],i=new Set;for(let a of[/\[Chunk\s*(\d+)\]/gi]){let o;for(;(o=a.exec(t))!==null;){let t=parseInt(o[1])-1;if(t>=0&&t<n.chunks.length&&!i.has(t)){i.add(t);let a=n.chunks[t],o=n.documents?.find(e=>e.id===a.documentId);if(!o)continue;r.push({id:e(),chunkId:a.id,documentId:a.documentId,documentName:o?.fileName||`未知`,text:a.content.slice(0,300),pageNumber:a.pageNumber,sectionTitle:a.sectionTitle||`正文`,relation:`uncertain`})}}}return r.slice(0,10)}},d={openai:`gpt-4o`,deepseek:`deepseek-v4-pro`,claude:`claude-sonnet-4-20250514`,gemini:`gemini-2.0-flash`,groq:`llama-3.3-70b-versatile`,mistral:`mistral-large-latest`,together:`meta-llama/Llama-3.3-70B-Instruct-Turbo`,openrouter:`anthropic/claude-sonnet-4`,siliconflow:`deepseek-ai/DeepSeek-V3`,qwen:`qwen-plus`,glm:`glm-4-plus`,moonshot:`moonshot-v1-8k`,doubao:`doubao-pro-32k`,minimax:`abab6.5s-chat`,stepfun:`step-2-16k`,modelscope:`qwen/Qwen2.5-72B-Instruct`,baidu:`ernie-4.0-8k`,nvidia:`meta/llama-3.3-70b-instruct`,github:`gpt-4o`};function f(){let e=t.getState().settings;if(!e.aiApiKey||e.aiProvider===`mock`)return e.aiProvider===`mock`?new i:new i(`未配置 ${e.aiProvider} 的 API 密钥，已自动切换到模拟模式。请在设置中填入 API Key 以使用真实 AI 服务。`);let n={openai:`https://api.openai.com/v1`,deepseek:`https://api.deepseek.com/v1`,claude:`https://api.anthropic.com/v1`,gemini:`https://generativelanguage.googleapis.com/v1beta/openai`,groq:`https://api.groq.com/openai/v1`,mistral:`https://api.mistral.ai/v1`,together:`https://api.together.xyz/v1`,openrouter:`https://openrouter.ai/api/v1`,siliconflow:`https://api.siliconflow.cn/v1`,qwen:`https://dashscope.aliyuncs.com/compatible-mode/v1`,glm:`https://open.bigmodel.cn/api/paas/v4`,moonshot:`https://api.moonshot.cn/v1`,doubao:`https://ark.cn-beijing.volces.com/api/v3`,minimax:`https://api.minimax.chat/v1`,stepfun:`https://api.stepfun.com/v1`,modelscope:`https://api-inference.modelscope.cn/v1`,baidu:`https://qianfan.baidubce.com/v2`,nvidia:`https://integrate.api.nvidia.com/v1`,github:`https://api.githubcopilot.com`,custom:e.aiBaseUrl||``}[e.aiProvider]||``;return n?new u({apiKey:e.aiApiKey,baseUrl:n,model:e.aiModel||d[e.aiProvider]||`gpt-4o`},e.aiProvider,e.aiProvider):new i}function p(){return f()}export{p as getAIProvider};