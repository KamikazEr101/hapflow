# 结果目录说明

本目录汇总 HapBench 在不同条件下的运行结果与对照数据。

## 子目录

- [after_fix/](after_fix/): 修复后结果，包含基线与消融输出（BenchOutput_baseline.txt、BenchOutput_hf1.txt、BenchOutput_hf2.txt、BenchOutput_hf3.txt）以及由这些输出生成的分析报告。
- [before_fix/](before_fix/): 未改动 Artifacts 的首次基线结果，文件结构与 after_fix 一致。
- [artifacts_results/](artifacts_results/): Artifacts 原始输出与 GT 标注文件（BenchOutput.txt、HapBench.txt）。
- [node_version_results/](node_version_results/): 不同 Node.js 版本（18/20/22/24）的基线输出，每个版本对应一个结果文件。
- [scripts/](scripts/): 使用不同 Node.js 版本运行基准实验的bash脚本与消融实验数据表格化的python脚本

## docs 文档

- [docs/0. 开题报告与进度安排.md](docs/0.%20%E5%BC%80%E9%A2%98%E6%8A%A5%E5%91%8A%E4%B8%8E%E8%BF%9B%E5%BA%A6%E5%AE%89%E6%8E%92.md): 项目选题背景、相关工作调研、阶段目标与里程碑。
- [docs/1. 复现结果偏差分析.md](docs/1.%20%E5%A4%8D%E7%8E%B0%E7%BB%93%E6%9E%9C%E5%81%8F%E5%B7%AE%E5%88%86%E6%9E%90.md): 复现结果与论文/Artifacts 的差异来源分析与证据。
- [docs/1.5. 消融实验实现.md](docs/1.5.%20%E6%B6%88%E8%9E%8D%E5%AE%9E%E9%AA%8C%E5%AE%9E%E7%8E%B0.md): 消融实验代码改动与运行方式说明。
- [docs/2. 实验结果分析.md](docs/2.%20%E5%AE%9E%E9%AA%8C%E7%BB%93%E6%9E%9C%E5%88%86%E6%9E%90.md): 基准实验结果分析与消融实验相对 baseline 的结论。
- [docs/3. 改进代码变动清单.md](docs/3.%20%E6%94%B9%E8%BF%9B%E4%BB%A3%E7%A0%81%E5%8F%98%E5%8A%A8%E6%B8%85%E5%8D%95.md): HTML 报告与异常路径修复等改动清单。
- [docs/4. 改进前后实验数据分析.md](docs/4.%20%E6%94%B9%E8%BF%9B%E5%89%8D%E5%90%8E%E5%AE%9E%E9%AA%8C%E6%95%B0%E6%8D%AE%E5%88%86%E6%9E%90.md): 改进前后基准与消融数据对比总结。
