import argparse
from pathlib import Path

CATEGORY_ORDER = [
    "Aliasing",
    "Anonymous Constructs",
    "Array-Like Structures",
    "Field And Object Sensitivity",
    "General Language Features",
    "OpenHarmony Specific APIs",
    "Lifecycle Modeling",
]


def parse_case_file(path: Path):
    cases = {}
    case_to_category = {}
    with path.open("r", encoding="utf-8") as handle:
        for raw_line in handle:
            line = raw_line.strip()
            if not line or "," not in line:
                continue
            left, right = line.rsplit(",", 1)
            count_str = right.strip()
            try:
                count = int(count_str)
            except ValueError:
                continue
            path_part = left.strip().replace("\\", "/")
            while path_part.startswith("../") or path_part.startswith("./"):
                path_part = path_part[3:]
            lower_part = path_part.lower()
            hapbench_idx = lower_part.find("hapbench/")
            if hapbench_idx != -1:
                path_part = path_part[hapbench_idx + len("hapbench/") :]
            parts = [p for p in path_part.split("/") if p]
            if len(parts) < 2:
                continue
            category = parts[0]
            case_name = parts[1]
            key = f"{category}/{case_name}"
            cases[key] = count
            case_to_category[key] = category
    return cases, case_to_category


def compute_stats(gt_cases, case_to_category, run_cases):
    stats = {}
    for key, gt_count in gt_cases.items():
        category = case_to_category.get(key, "Unknown")
        if category not in stats:
            stats[category] = {"count": 0, "tp": 0, "tn": 0, "fp": 0, "fn": 0}
        stats[category]["count"] += 1
        gt_pos = gt_count > 0
        run_pos = run_cases.get(key, 0) > 0
        if gt_pos and run_pos:
            stats[category]["tp"] += 1
        elif gt_pos and not run_pos:
            stats[category]["fn"] += 1
        elif not gt_pos and run_pos:
            stats[category]["fp"] += 1
        else:
            stats[category]["tn"] += 1

    total = {"count": 0, "tp": 0, "tn": 0, "fp": 0, "fn": 0}
    for category_stats in stats.values():
        for key in total:
            total[key] += category_stats[key]
    return stats, total


def precision_recall(total):
    precision = 0.0
    recall = 0.0
    if total["tp"] + total["fp"] > 0:
        precision = total["tp"] / (total["tp"] + total["fp"])
    if total["tp"] + total["fn"] > 0:
        recall = total["tp"] / (total["tp"] + total["fn"])
    return precision, recall


def ordered_categories(stats):
    seen = set(stats.keys())
    ordered = [c for c in CATEGORY_ORDER if c in seen]
    ordered.extend(sorted(c for c in seen if c not in CATEGORY_ORDER))
    return ordered


def format_baseline_table(stats, total):
    lines = [
        "| Category | Count | TP | TN | FP | FN |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for category in ordered_categories(stats):
        s = stats[category]
        lines.append(
            f"| {category} | {s['count']} | {s['tp']} | {s['tn']} | {s['fp']} | {s['fn']} |"
        )
    lines.append(
        f"| **Total** | **{total['count']}** | **{total['tp']}** | **{total['tn']}** | **{total['fp']}** | **{total['fn']}** |"
    )
    return "\n".join(lines)


def format_ablation_table(stats_map, total_map):
    lines = [
        "| Category | Count | hf1_TP | hf1_TN | hf1_FP | hf1_FN | hf2_TP | hf2_TN | hf2_FP | hf2_FN | hf3_TP | hf3_TN | hf3_FP | hf3_FN |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    categories = ordered_categories(stats_map["hf1"])
    for category in categories:
        s1 = stats_map["hf1"][category]
        s2 = stats_map["hf2"][category]
        s3 = stats_map["hf3"][category]
        lines.append(
            "| {category} | {count} | {hf1_tp} | {hf1_tn} | {hf1_fp} | {hf1_fn} | {hf2_tp} | {hf2_tn} | {hf2_fp} | {hf2_fn} | {hf3_tp} | {hf3_tn} | {hf3_fp} | {hf3_fn} |".format(
                category=category,
                count=s1["count"],
                hf1_tp=s1["tp"],
                hf1_tn=s1["tn"],
                hf1_fp=s1["fp"],
                hf1_fn=s1["fn"],
                hf2_tp=s2["tp"],
                hf2_tn=s2["tn"],
                hf2_fp=s2["fp"],
                hf2_fn=s2["fn"],
                hf3_tp=s3["tp"],
                hf3_tn=s3["tn"],
                hf3_fp=s3["fp"],
                hf3_fn=s3["fn"],
            )
        )
    t1 = total_map["hf1"]
    t2 = total_map["hf2"]
    t3 = total_map["hf3"]
    lines.append(
        "| **Total** | **{count}** | **{hf1_tp}** | **{hf1_tn}** | **{hf1_fp}** | **{hf1_fn}** | **{hf2_tp}** | **{hf2_tn}** | **{hf2_fp}** | **{hf2_fn}** | **{hf3_tp}** | **{hf3_tn}** | **{hf3_fp}** | **{hf3_fn}** |".format(
            count=t1["count"],
            hf1_tp=t1["tp"],
            hf1_tn=t1["tn"],
            hf1_fp=t1["fp"],
            hf1_fn=t1["fn"],
            hf2_tp=t2["tp"],
            hf2_tn=t2["tn"],
            hf2_fp=t2["fp"],
            hf2_fn=t2["fn"],
            hf3_tp=t3["tp"],
            hf3_tn=t3["tn"],
            hf3_fp=t3["fp"],
            hf3_fn=t3["fn"],
        )
    )
    return "\n".join(lines)


def format_metric_table(metrics):
    lines = [
        "| Metric | Value |",
        "| :--- | :--- |",
        f"| Precision | {metrics[0]*100:.2f}% |",
        f"| Recall | {metrics[1]*100:.2f}% |",
    ]
    return "\n".join(lines)


def format_ablation_metric_table(metrics_map):
    lines = [
        "| Metric | hf1 | hf2 | hf3 |",
        "| :--- | :--- | :--- | :--- |",
        "| Precision | {hf1_p:.2f}% | {hf2_p:.2f}% | {hf3_p:.2f}% |".format(
            hf1_p=metrics_map["hf1"][0] * 100,
            hf2_p=metrics_map["hf2"][0] * 100,
            hf3_p=metrics_map["hf3"][0] * 100,
        ),
        "| Recall | {hf1_r:.2f}% | {hf2_r:.2f}% | {hf3_r:.2f}% |".format(
            hf1_r=metrics_map["hf1"][1] * 100,
            hf2_r=metrics_map["hf2"][1] * 100,
            hf3_r=metrics_map["hf3"][1] * 100,
        ),
    ]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Generate ablation summary tables.")
    parser.add_argument("--gt", default="artifacts_results/HapBench.txt", help="GT file path")
    parser.add_argument(
        "--baseline",
        default="results/after_fix/BenchOutput_baseline.txt",
        help="Baseline output path",
    )
    parser.add_argument(
        "--hf1",
        default="results/after_fix/BenchOutput_hf1.txt",
        help="hf1 output path",
    )
    parser.add_argument(
        "--hf2",
        default="results/after_fix/BenchOutput_hf2.txt",
        help="hf2 output path",
    )
    parser.add_argument(
        "--hf3",
        default="results/after_fix/BenchOutput_hf3.txt",
        help="hf3 output path",
    )
    parser.add_argument(
        "--out",
        default="消融实验分析.md",
        help="Output markdown path",
    )
    args = parser.parse_args()

    gt_path = Path(args.gt)
    baseline_path = Path(args.baseline)
    hf1_path = Path(args.hf1)
    hf2_path = Path(args.hf2)
    hf3_path = Path(args.hf3)

    gt_cases, case_to_category = parse_case_file(gt_path)

    baseline_cases, _ = parse_case_file(baseline_path)
    hf1_cases, _ = parse_case_file(hf1_path)
    hf2_cases, _ = parse_case_file(hf2_path)
    hf3_cases, _ = parse_case_file(hf3_path)

    baseline_stats, baseline_total = compute_stats(gt_cases, case_to_category, baseline_cases)
    hf1_stats, hf1_total = compute_stats(gt_cases, case_to_category, hf1_cases)
    hf2_stats, hf2_total = compute_stats(gt_cases, case_to_category, hf2_cases)
    hf3_stats, hf3_total = compute_stats(gt_cases, case_to_category, hf3_cases)

    baseline_metrics = precision_recall(baseline_total)
    metrics_map = {
        "hf1": precision_recall(hf1_total),
        "hf2": precision_recall(hf2_total),
        "hf3": precision_recall(hf3_total),
    }

    ablation_stats = {"hf1": hf1_stats, "hf2": hf2_stats, "hf3": hf3_stats}
    ablation_totals = {"hf1": hf1_total, "hf2": hf2_total, "hf3": hf3_total}

    output_lines = [
        "# Ablation Experiment Tables",
        "",
        "## Baseline",
        format_baseline_table(baseline_stats, baseline_total),
        "",
        "### Metrics",
        format_metric_table(baseline_metrics),
        "",
        "## Ablation",
        format_ablation_table(ablation_stats, ablation_totals),
        "",
        "### Metrics",
        format_ablation_metric_table(metrics_map),
        "",
    ]

    out_path = Path(args.out)
    out_path.write_text("\n".join(output_lines), encoding="utf-8")


if __name__ == "__main__":
    main()
