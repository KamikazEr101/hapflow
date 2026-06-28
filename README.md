# HapFlow 改进版复现包

本仓库是在 HapFlow 原始复现包基础上整理的改进版。当前代码已经包含两类改动：

- HTML 污点路径报告：将检测到的泄漏路径映射回 ArkTS 源码，展示 Source、Sink 和中间传播步骤。
- 异常流传播修复：修复 `throw/catch` 场景下 `PathEdgePoint` 构造时复用传播目标的问题，避免后续数据流事实受到前一次异常后继的影响。

完整复现过程、实验结果和分析文档保存在 [results/](results/) 目录下。

## 目录结构

```text
.
├── arkanalyzer/          # HapFlow 依赖的 TypeScript 静态分析框架
├── hapflow/              # HapFlow 主体实现、Source/Sink 配置和实验脚本
├── HapBench/             # HapBench 基准测试用例
├── sdk/                  # OpenHarmony SDK，需从 figshare 下载后本地放置
├── artifacts_results/    # 原复现包输出与 HapBench 标注文件
├── results/              # 本次复现、消融、改进前后对比和报告文档
└── README.md
```

## 环境要求

建议使用与本次实验接近的环境：

- Node.js 18 或更高版本
- npm
- TypeScript，由项目依赖安装即可
- Python 3，用于整理实验统计表
- OpenHarmony SDK，从 figshare 下载后放在仓库根目录的 `sdk/` 下

本次实验在 Ubuntu 20.04 LTS 环境下复现；Windows 也可以运行，但路径分隔符和 PowerShell 转义需要注意。下文命令默认从仓库根目录执行。

## 安装

1. 准备 SDK

   SDK 目录体积较大，不适合提交到 GitHub。请先从原论文复现包的 figshare 页面下载 SDK：

   <https://figshare.com/s/8e5c07d1d6d6da88439b>

   下载并解压后，将 `sdk/` 目录放到仓库根目录，保证以下路径存在：

   ```text
   sdk/default/openharmony/ets
   sdk/default/hms/ets
   ```

   如果缺少 SDK，HapFlow 无法构建待分析项目的场景模型。

2. 安装 `arkanalyzer` 依赖

   ```bash
   cd arkanalyzer
   npm install
   cd ..
   ```

3. 安装 `hapflow` 依赖

   ```bash
   cd hapflow
   npm install
   cd ..
   ```

4. 可选：检查 TypeScript 编译

   ```bash
   cd hapflow
   npx tsc -p tsconfig.json
   cd ..
   ```

   HapFlow 的实验脚本通过 `ts-node` 直接引用 `arkanalyzer/src`，通常不需要先构建 `arkanalyzer`。如果需要单独检查 `arkanalyzer`，可在 `arkanalyzer/` 下运行 `npm run build`。

## 单个项目分析

单项目分析入口是 [hapflow/tests/RealAppTest.ts](hapflow/tests/RealAppTest.ts)。

默认脚本分析 `HapBench/General Language Features/Loop1`。如需分析其他项目，修改脚本中的：

```ts
const projectPath = "..\\HapBench\\General Language Features\\Loop1";
```

运行命令：

```bash
cd hapflow
npx ts-node -r tsconfig-paths/register .\tests\RealAppTest.ts
```

输出文件：

- `hapflow/out/report.html`：单项目 HTML 污点路径报告
- `hapflow/out/HapFlow.log`：运行日志

Source 和 Sink 配置位于：

- [hapflow/tests/resources/sources.json](hapflow/tests/resources/sources.json)
- [hapflow/tests/resources/sinks.json](hapflow/tests/resources/sinks.json)

如果需要调整污点源或汇点，应优先修改这两个 JSON 文件。

## HapBench 基准实验

基准实验会批量运行 [HapBench/](HapBench/) 下的 67 个测试用例，入口脚本是 [hapflow/tests/BenchTest.ts](hapflow/tests/BenchTest.ts)。

运行命令：

```bash
cd hapflow
npx ts-node -r tsconfig-paths/register .\tests\BenchTest.ts
```

输出文件：

- `hapflow/out/BenchOutput.txt`：每个用例检测到的泄漏数量
- `hapflow/out/BenchPerformance.csv`：每个用例的运行时间、内存、边数量和代码行数
- `hapflow/out/reports/*.html`：检测到泄漏的用例对应的 HTML 路径报告

基准实验的当前改进后归档结果见：

- [results/after_fix/BenchOutput_baseline.txt](results/after_fix/BenchOutput_baseline.txt)
- [results/after_fix/reports/](results/after_fix/reports/)
- [results/docs/4. 改进前后实验数据分析.md](results/docs/4.%20%E6%94%B9%E8%BF%9B%E5%89%8D%E5%90%8E%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E5%88%86%E6%9E%90.md)

本次改进后的完整模式结果为：

| 指标 | 数值 |
| :--- | :--- |
| TP | 54 |
| TN | 10 |
| FP | 2 |
| FN | 1 |
| Precision | 96.43% |
| Recall | 98.18% |

## 消融实验

消融实验入口是 [hapflow/tests/AblationBenchTest.ts](hapflow/tests/AblationBenchTest.ts)，实现说明见 [results/docs/1.5. 消融实验实现.md](results/docs/1.5.%20%E6%B6%88%E8%9E%8D%E5%AE%9E%E9%AA%8C%E5%AE%9E%E7%8E%B0.md)。

支持四种模式：

| 模式 | 含义 |
| :--- | :--- |
| `baseline` | 完整改进后 HapFlow |
| `hf1` | 关闭 HarmonyMain 统一入口建模，改用 `EntryAbility.onCreate` 作为入口 |
| `hf2` | 关闭闭包相关污点传播 |
| `hf3` | 关闭 callback source 识别 |

分别运行：

```bash
cd hapflow
npx ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts baseline
npx ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf1
npx ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf2
npx ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf3
```

输出文件：

- `hapflow/out/ablation/BenchOutput_baseline.txt`
- `hapflow/out/ablation/BenchOutput_hf1.txt`
- `hapflow/out/ablation/BenchOutput_hf2.txt`
- `hapflow/out/ablation/BenchOutput_hf3.txt`
- `hapflow/out/ablation/summary.csv`

如果希望将新跑出的消融结果整理成 Markdown 表格，可从仓库根目录运行：

```powershell
python results/scripts/ablation_report.py `
  --gt artifacts_results/HapBench.txt `
  --baseline hapflow/out/ablation/BenchOutput_baseline.txt `
  --hf1 hapflow/out/ablation/BenchOutput_hf1.txt `
  --hf2 hapflow/out/ablation/BenchOutput_hf2.txt `
  --hf3 hapflow/out/ablation/BenchOutput_hf3.txt `
  --out hapflow/out/ablation/消融实验分析.md
```

在 Bash 中可写为：

```bash
python results/scripts/ablation_report.py \
  --gt artifacts_results/HapBench.txt \
  --baseline hapflow/out/ablation/BenchOutput_baseline.txt \
  --hf1 hapflow/out/ablation/BenchOutput_hf1.txt \
  --hf2 hapflow/out/ablation/BenchOutput_hf2.txt \
  --hf3 hapflow/out/ablation/BenchOutput_hf3.txt \
  --out hapflow/out/ablation/消融实验分析.md
```

已归档的改进后消融结果见 [results/after_fix/消融实验分析.md](results/after_fix/%E6%B6%88%E8%9E%8D%E5%AE%9E%E9%AA%8C%E5%88%86%E6%9E%90.md)。

## 改进内容说明

### HTML 污点路径报告

实现集中在 [hapflow/src/ReportGenerator.ts](hapflow/src/ReportGenerator.ts)，主要能力包括：

- 按泄漏路径生成可折叠 HTML 报告。
- 展示源码位置、所属方法、Source/Sink 标记和传播步骤。
- 将 IR 语句映射回 ArkTS 源码片段，目标行高亮。
- 对同一源码行上的多条 IR 语句增加备注，便于区分。

### 异常流传播修复

修复位于 [hapflow/src/DataflowSolver.ts](hapflow/src/DataflowSolver.ts)。旧实现会在处理 `ArkThrowStmt` 时直接改写循环中的 `stmt`，导致同一组 fact 中后续 fact 可能使用被前一次迭代改写后的传播目标。改进后使用 `targetStmt` 保存当前 fact 的目标语句：

```diff
 for (let fact of set) {
+    let targetStmt = stmt;
     if (end.node instanceof ArkThrowStmt) {
-        stmt = [...this.getChildren(stmt)][0];
+        targetStmt = [...this.getChildren(stmt)][0];
     }
-    let edgePoint = new PathEdgePoint<D>(stmt, fact);
+    let edgePoint = new PathEdgePoint<D>(targetStmt, fact);
 }
```

该修复使改进后基准实验中 TP 从 53 增加到 54，FN 从 2 减少到 1，FP 保持不变。

更完整的改动说明见 [results/docs/3. 改进代码变动清单.md](results/docs/3.%20%E6%94%B9%E8%BF%9B%E4%BB%A3%E7%A0%81%E5%8F%98%E5%8A%A8%E6%B8%85%E5%8D%95.md)。

## 结果目录

常用结果文件：

- [artifacts_results/HapBench.txt](artifacts_results/HapBench.txt)：HapBench 标注文件
- [artifacts_results/BenchOutput.txt](artifacts_results/BenchOutput.txt)：原复现包输出
- [results/before_fix/](results/before_fix/)：改进前本地复现结果
- [results/after_fix/](results/after_fix/)：改进后本地复现结果
- [results/node_version_results/](results/node_version_results/)：不同 Node.js 版本下的对照结果
- [results/docs/](results/docs/)：复现差异、实验分析、改进说明和报告文档

更多说明见 [results/README.md](results/README.md)。

## 常见问题

### 找不到 SDK

请先从 <https://figshare.com/s/8e5c07d1d6d6da88439b> 下载并解压 SDK，然后确认 `sdk/default/openharmony/ets` 和 `sdk/default/hms/ets` 存在。脚本中的 SDK 路径是相对于 `hapflow/` 目录写的，因此从 `hapflow` 目录运行脚本时会解析到仓库根目录下的 `sdk/`。

### 模块路径无法解析

请确认命令中包含：

```bash
-r tsconfig-paths/register
```

HapFlow 使用 `tsconfig.json` 中的路径别名解析 `@ArkAnalyzer/*` 和 `src/*`。

### Windows 与 Linux 路径差异

脚本内部同时处理了常见的 Windows 和 Linux 路径形式。若手动修改路径，建议优先使用相对于 `hapflow/` 目录的路径，并保持 SDK、HapBench 的目录结构不变。

## 参考文档

- [results/docs/1. 复现结果偏差分析.md](results/docs/1.%20%E5%A4%8D%E7%8E%B0%E7%BB%93%E6%9E%9C%E5%81%8F%E5%B7%AE%E5%88%86%E6%9E%90.md)
- [results/docs/1.5. 消融实验实现.md](results/docs/1.5.%20%E6%B6%88%E8%9E%8D%E5%AE%9E%E9%AA%8C%E5%AE%9E%E7%8E%B0.md)
- [results/docs/2. 实验结果分析.md](results/docs/2.%20%E5%AE%9E%E9%AA%8C%E7%BB%93%E6%9E%9C%E5%88%86%E6%9E%90.md)
- [results/docs/3. 改进代码变动清单.md](results/docs/3.%20%E6%94%B9%E8%BF%9B%E4%BB%A3%E7%A0%81%E5%8F%98%E5%8A%A8%E6%B8%85%E5%8D%95.md)
- [results/docs/4. 改进前后实验数据分析.md](results/docs/4.%20%E6%94%B9%E8%BF%9B%E5%89%8D%E5%90%8E%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E5%88%86%E6%9E%90.md)
