# NORA

[English](README.md) | [中文](README.zh-CN.md)

NORA 是 Nurse Operations and Response Assistance 的缩写，可以理解为“护理运营与响应辅助系统”。

这个仓库包含当前的 NORA MVP：一个以床位为中心的护理协调系统。它把患者或住户的请求、沉默模式和设备事件，转成结构化、可追溯、可审计的护理工作流。NORA 不是开放式床旁 AI 聊天机器人，而是一个受控的请求与状态协调系统。

## 创业项目定位

NORA 面向养老院、护理机构和医院病房场景。这里的核心问题不是“有没有 AI”，而是护理团队每天面对大量低上下文、难判断、难追踪的床旁需求。

目标痛点很具体：

- 患者或住户可能按铃、说话、重复请求，或者长时间没有互动。
- 护士和护理人员经常只知道“某个房间/床位呼叫了”，但不知道对方具体需要水、如厕、移动协助、翻译、疼痛处理，还是更紧急的关注。
- 多语言沟通、表达不清、交接遗漏和未完成请求，会让本来简单的护理任务变成高噪音工作流。
- 机构希望引入创新，但很难接受一个声称能诊断、预测病情、给治疗建议或替代呼叫系统的“AI 护士”。

NORA 针对的是这个中间地带：它不扮演医生或护士，而是做床位和护理团队之间的结构化协调层。它帮助团队看到：这个床位请求了什么、什么还没有解决、什么时候出现了预期互动缺失、后续谁处理了，以及事后有什么证据可以复盘。

一个典型的 NORA 场景可以这样理解：

1. 住户按下床旁按钮，或者说“我需要帮忙”。
2. NORA 捕获原始表达，并把它转成受控的运营事件。
3. 事件会绑定到床位、房间、设备和时间戳。
4. 系统判断这是普通请求、未解决请求、模糊请求、紧急关注，还是不应该由系统直接回答的内容。
5. 工作人员看到的是更清楚的床位任务，而不是只有“某床位呼叫了”的低上下文提示。
6. 患者或住户端只收到经过批准的状态回复，例如“请求已收到”。
7. 请求、状态、工作人员后续动作都会留下审计证据。

这也是 NORA 选择“床位”作为锚点，而不是抽象用户画像的原因。在真实病房或养老机构中，护理团队是围绕物理位置工作：12 床、4 号房、B 区、某个住户房间。床位锚点让系统更容易理解、更容易审计，也更容易和现有护理流程衔接。

## 为什么这是一个创业机会

NORA 的价值不只是一个提示词或聊天界面。真正有防御性的部分，是围绕床位建立起来的运营数据和工作流：

- 以床位为中心的状态管理
- 固定且受控的请求类别
- 经过批准的患者/住户端回复话术
- 员工反馈和纠错闭环
- 每次请求、响应和处理动作的审计记录
- 设备信号、沉默信号和护理流程信号都绑定到真实床位

这让 NORA 在创业比赛和早期试点沟通中更有说服力。它不是“又一个 AI 聊天机器人”，而是一个更贴近真实护理运营的系统：用 AI 帮助理解输入，但把产品边界放在护理协调、可审计性、隐私和工作人员工作流上。

## 目标用户与购买逻辑

NORA 的设计围绕几个真实角色：

- 患者和住户：
  需要用简单方式表达需求，并知道自己的请求已经被理解。
- 护士和护理人员：
  希望在进入房间前知道每个床位大概需要什么，而不是每次都从零开始确认。
- 护士长和护理主管：
  需要看到未解决请求、重复呼叫、沉默缺口和升级压力。
- 机构运营者：
  需要更好的服务证据、更少模糊请求，以及在投诉或事件之后可以复盘的记录。
- IT、隐私和治理团队：
  需要清晰的系统边界、日志、部署控制，以及不会被包装成临床决策系统的产品。

第一个买方沟通不应该是“购买我们的 AI 护士”。更稳妥的表达是：

> “NORA 帮助你的团队把模糊的床旁沟通转成结构化护理工作流，同时保持人工决策权，并保留现有紧急响应通道。”

这个切入点更可信，因为它解决的是机构已经理解的运营痛点，而不是要求买方立即接受一个高风险临床 AI 角色。

## 创业申请叙事

如果用于创业比赛、加速器申请或早期路演，NORA 可以用五点解释：

- 问题：
  床旁沟通高频、低上下文、多语言、难追踪。
- 解决方案：
  把明确请求和预期互动缺失转成结构化、以床位为中心的工作人员任务。
- 创新点：
  把受控 AI 理解、边缘设备路线、确定性输出控制和审计优先工作流结合在一起。
- 市场切入：
  先作为现有护士呼叫和护理流程旁边的增强层，而不是第一天就替代关键基础设施。
- 负责任 AI 定位：
  避免诊断、预后、治疗建议和临床风险预测表述，把 AI 限制在运营协调角色中。

NORA 的现实创业价值在于：它可以先用软件快速验证工作流，再逐步扩展到边缘设备、机构策略、系统集成和运营数据分析。

## 商业切入与采用路径

NORA 的早期商业路径应该是渐进式的：

1. Demo-backed workflow：
   展示床旁请求、护士看板、安全回复边界、bridge 模拟器和离线/降级行为。
2. Controlled simulation：
   测试工作人员是否觉得床位看板比普通呼叫提示更清楚。
3. Shadow-mode pilot：
   让 NORA 在现有系统旁边运行，工作人员可以审阅输出，但不把它作为主呼叫路径。
4. Assisted operational pilot：
   把 NORA 作为第二层协调信号使用，认证护士呼叫和紧急流程仍然是主路径。
5. Site-specific integration：
   在技术、隐私和治理审查之后，再接入机构批准的工作流通道。

早期价值应该用运营指标衡量，例如请求上下文是否更清楚、工作人员是否更快理解需求、模糊追问是否减少、未解决任务是否更容易跟踪、审计证据是否更完整。

## 产品主张

NORA 当前最稳妥的 v1 产品主张是：

> NORA 在不替代现有护士呼叫和紧急响应路径的前提下，把模糊的床旁请求和预期互动缺失，转成结构化、以床位为锚点、可审计的工作人员任务。

NORA 可以在内部使用 AI 做语音转文字、翻译、分类和结构化提取，但患者/住户看到或听到的内容只能来自受控的请求确认和状态回复。

NORA 不是：

- AI 护士
- 诊断或预后系统
- 用药或治疗建议系统
- 认证护士呼叫系统的替代品
- 独立紧急响应系统

产品边界文档位于：

- `docs/product/`
- `docs/safety/`
- `docs/architecture/`

## MVP 形态

当前 MVP 是一个可运行的软件原型，重点验证真实工作流，而不是过度包装 AI 能力：

- 床旁 Web 界面捕获请求，并只展示经过批准的患者端状态回复。
- TypeScript 后端接收设备事件并持久化工作流状态。
- Workflow 服务把每个输入转成受控的请求生命周期。
- Python edge AI safety 服务负责内部理解、分类、结构化提取和保守降级。
- 护士看板展示以床位为中心的请求、未解决事项、紧急标记和审计细节。
- Bridge 和硬件模拟器证明 retrofit 集成、降级模式、离线缓冲和紧急兜底行为，但不声称已经完成真实医院生产集成。

MVP 的价值不是“AI 诊断”。它的价值是让工作人员更清楚地协调床位需求：谁请求了什么、什么还没解决、什么变得紧急、哪里出现沉默，以及事后能否追溯。

## 用户与买方痛点总结

NORA 的直接用户包括：

- 患者或住户：希望表达需求，并知道自己的请求被接收。
- 护士和护理人员：希望更快知道每个床位需要什么。
- 护士长或护理主管：希望看到未解决任务、异常积压和跨床位压力。
- 机构管理者：希望改善响应质量、审计证据和运营效率。
- IT 与治理团队：需要系统边界清晰、日志完整、部署可控。

NORA 试图解决的商业痛点包括：

- 低上下文呼叫造成无效往返和判断成本。
- 语言障碍让简单请求变慢。
- 患者或住户不确定请求是否被理解，体验变差。
- 未解决请求和沉默缺乏清晰跟踪。
- 机构需要创新，但不想承担“临床 AI 决策系统”的额外风险。

## 架构方向

NORA 有三条输入实现路线，但共享同一个后端和护士看板：

- Version 1 Web prototype：
  用床旁 Web 页面验证语音、按钮和沉默输入，适合快速验证工作流。
- Version 2A Edge device：
  床旁或可穿戴设备在本地处理 VAD、ASR、归一化和受控标签，再发送结构化事件。
- Version 2B NVIDIA option：
  同样的边缘设备方向，可以选择 NVIDIA Canary 或 Parakeet 做 ASR，并用 Triton/NIM 做推理服务。

所有路径最终进入同一个 NORA Core：事件网关、床位上下文解析、运营校验、床位状态与策略引擎、动作与审计存储、护士看板。

## 核心请求流程

主要床旁到护士流程是：

```txt
bedside input
  -> services/api
  -> workflow request lifecycle
  -> services/edge-ai-safety
  -> structured request + zone + approved response class
  -> persistence + audit
  -> nurse dashboard / bridge / admin surfaces
  -> approved bedside status response
```

更具体地说：

1. 床旁 UI 捕获患者原始表达，并在可用时生成英文预览。
2. `services/api` 接收设备事件并持久化请求。
3. `services/workflow` 把请求转成护士任务生命周期和批准后的床旁状态回复。
4. `services/edge-ai-safety` 做输入归一化、语义理解、结构化提取和保守降级。
5. 不确定性会向工作人员可见方向升级，而不是静默变成绿色低风险。
6. deterministic broker 是患者端输出的最终控制点。
7. 审计事件、护士任务和 bridge 输出，都从受控结果中写入。
8. 护士看板读取任务状态；床旁端只接收消息目录中批准过的话术。

## 安全与产品边界

必须保持这些规则：

- AI 用于理解、翻译、分类和结构化提取。
- `services/workflow` 拥有床旁请求生命周期状态。
- `packages/message-catalog` 拥有批准后的患者端话术。
- deterministic broker 是患者端输出的最终权威。
- 紧急升级不能依赖模型完成推理。
- 不确定内容要让工作人员可见，而不是被当作普通请求。
- 护士看板默认紧急展示应使用明确的 `emergencyFlag`，而不是依赖类别或 zone 推断。

## 启动 MVP

最快可运行体验是 demo-backed 路径：

```bash
pnpm install
pnpm software:prototype:verify
pnpm demo:surfaces
```

然后打开：

- Bedside UI: `http://localhost:3000`
- Nurse dashboard: `http://localhost:3001`
- Admin console，如果使用 `pnpm demo:surfaces -- --admin` 启动: `http://localhost:3002`

如果需要 API、PostgreSQL、Redis 和 safety service 都参与，可以使用 live local 路径：

```bash
cp .env.example .env
pnpm install
pnpm infra:up
pnpm local:token:nurse
pnpm local:safety
pnpm local:api
pnpm local:bedside
pnpm local:nurse
```

每个 `pnpm local:*` 服务命令建议单独开一个终端运行。

## 版本要求

项目期望环境：

- Node 24
- `pnpm` 10
- Python 3.12

固定版本参考：

- `.nvmrc`
- `.node-version`
- `.python-version`
- `package.json`
- `pyproject.toml`

## 验证命令

常用局部检查：

```bash
pnpm contracts:validate
pnpm test:bedside
pnpm test:nurse
pnpm test:api
pnpm test:workflow
pnpm safety:test
```

完整软件原型检查：

```bash
pnpm software:prototype:verify
```

更强的全仓库检查：

```bash
pnpm ci:verify
```

## 当前就绪状态

- Demo-backed investor path：ready
- Software prototype verification path：ready
- Bed-centred MVP local launch path：ready for local development and demos
- Live API-backed path：conditional，需要在目标机器上完整演练
- Pilot readiness：not yet
- Physical device readiness：not yet

请始终区分软件 demo 就绪、live local 就绪和真实试点就绪。NORA 当前是一个清晰的创业 MVP 和软件原型，不应被包装成已经完成临床生产部署的系统。
