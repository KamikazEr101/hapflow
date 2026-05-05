import { PointerAnalysis } from "@ArkAnalyzer/src/callgraph/pointerAnalysis/PointerAnalysis";
import { PointerAnalysisConfig } from "@ArkAnalyzer/src/callgraph/pointerAnalysis/PointerAnalysisConfig";
import { SceneConfig, Sdk } from "@ArkAnalyzer/src/Config";
import { DummyMainCreater } from "@ArkAnalyzer/src/core/common/DummyMainCreater";
import { ArkMethod } from "@ArkAnalyzer/src/core/model/ArkMethod";
import { Scene } from "@ArkAnalyzer/src/Scene";
import fs from "fs";
import * as path from "path";
import { TaintAnalysisChecker } from "src/TaintAnalysis";
import { TaintAnalysisSolver } from "src/TaintAnalysisSolver";

type AblationMode = "baseline" | "hf1" | "hf2" | "hf3";

// Usage:
// ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts baseline
// ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf1
// ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf2
// ts-node -r tsconfig-paths/register .\tests\AblationBenchTest.ts hf3
const modeArg = (process.argv[2] || "baseline").toLowerCase();
const mode: AblationMode = ["baseline", "hf1", "hf2", "hf3"].includes(modeArg)
    ? (modeArg as AblationMode)
    : "baseline";

// Configurable call graph algorithm.
const CG_ALGORITHM: "CHA" | "RTA" = "CHA";

const outputDir = "out/ablation";
const outputFile = `${outputDir}/BenchOutput_${mode}.txt`;
const resultCsv = `${outputDir}/summary.csv`;

const sdks: Sdk[] = [
    {
        name: "ohosSdk",
        path: "../sdk/default/openharmony/ets",
        moduleName: ""
    },
    {
        name: "hmsSdk",
        path: "../sdk/default/hms/ets",
        moduleName: ""
    }
];

const allPaths: string[] = [];
listFilesInDirectorySync("../HapBench");

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}
fs.writeFileSync(outputFile, "");
if (!fs.existsSync(resultCsv)) {
    fs.writeFileSync(resultCsv, "mode,project,leaks\n");
}

console.log(`[Ablation] mode=${mode}, cases=${allPaths.length}`);
for (const name of allPaths) {
    try {
        const leaks = taintTest(name, mode);
        fs.appendFileSync(outputFile, `${name} , ${leaks}\n`, "utf8");
        fs.appendFileSync(resultCsv, `${mode},${name},${leaks}\n`, "utf8");
    } catch (err) {
        console.error(name);
        console.error(err);
    }
}

function listFilesInDirectorySync(dirPath: string): void {
    const files = fs.readdirSync(dirPath);
    files.forEach(file => {
        try {
            if (file === ".git") {
                return;
            }
            const fullPath = path.join(dirPath, file);
            const finalFiles = fs.readdirSync(fullPath);
            finalFiles.forEach(ff => {
                allPaths.push(path.join(fullPath, ff));
            });
        } catch {
            // ignore non-directory nodes
        }
    });
}

function buildEntryWithMode(scene: Scene, currentMode: AblationMode): ArkMethod | undefined {
    if (currentMode !== "hf1") {
        const creater = new DummyMainCreater(scene);
        creater.createDummyMain();
        return creater.getDummyMain();
    }

    // hf1: disable HarmonyMain modeling and use EntryAbility.onCreate as entry.
    const cls = scene.getClasses().find(c => c.getName() === "EntryAbility");
    if (!cls) {
        return undefined;
    }
    const entry = cls.getMethodWithName("onCreate");
    if (!entry || !entry.getCfg()) {
        return undefined;
    }
    return entry;
}

function taintTest(projectPath: string, currentMode: AblationMode): number {
    const config: SceneConfig = new SceneConfig();
    config.buildConfig(projectPath, projectPath, sdks);
    config.buildFromProjectDir(projectPath);

    const scene = new Scene();
    scene.buildSceneFromProjectDir(config);
    scene.inferTypes();

    const entryMethod = buildEntryWithMode(scene, currentMode);
    if (!entryMethod || !entryMethod.getCfg()) {
        // Keep the case in statistics for hf1 instead of skipping it.
        console.log(`[${currentMode}] no valid entry in ${projectPath}, count as 0 leak`);
        return 0;
    }

    const entryStmt = [...entryMethod.getCfg()!.getBlocks()][0].getStmts()[entryMethod.getParameters().length];

    const ptaConfig = PointerAnalysisConfig.create(1, "./out");
    const pta = PointerAnalysis.pointerAnalysisForWholeProject(scene, ptaConfig);

    const problem = new TaintAnalysisChecker(entryStmt, entryMethod, pta);
    problem.addSinksFromJson("tests/resources/sinks.json");
    problem.addSourcesFromJson("tests/resources/sources.json");

    if (currentMode === "hf2") {
        problem.setEnableClosureTaint(false);
    }
    if (currentMode === "hf3") {
        problem.setEnableCallbackSource(false);
    }

    const solver = new TaintAnalysisSolver(problem, scene, pta, undefined, CG_ALGORITHM);
    solver.solve();

    const outcome = problem.getOutcome();
    if (outcome.length < 1) {
        console.log(`cannot find leak in ${projectPath}`);
    }
    return outcome.length;
}
