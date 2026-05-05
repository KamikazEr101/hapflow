
import { PointerAnalysis } from "@ArkAnalyzer/src/callgraph/pointerAnalysis/PointerAnalysis";
import { PointerAnalysisConfig } from "@ArkAnalyzer/src/callgraph/pointerAnalysis/PointerAnalysisConfig";
import { SceneConfig, Sdk } from "@ArkAnalyzer/src/Config";
import { DummyMainCreater } from "@ArkAnalyzer/src/core/common/DummyMainCreater";
import { Scene } from "@ArkAnalyzer/src/Scene";
import fs from 'fs';
import * as path from 'path';
import { LightTaintAnalysis } from "src/LightTaintAnalysis";
import { TaintAnalysisChecker } from "src/TaintAnalysis";
import { TaintAnalysisSolver } from "src/TaintAnalysisSolver";
import { ReportGenerator } from "src/ReportGenerator";

//  ts-node -r tsconfig-paths/register  .\tests\BenchTest.ts
const config_path = "tests/resources/ArkDroidbench.json";

// 可配置项：Call Graph 算法，可选 'CHA' 或 'RTA'
const CG_ALGORITHM: 'CHA' | 'RTA' = 'CHA';

let allPaths: string[] = []

// 使用示例：列举当前目录下的所有文件
listFilesInDirectorySync('../HapBench');
const outputFile = 'out/BenchOutput.txt'
const csvFile = 'out/BenchPerformance.csv'
fs.writeFileSync(outputFile, '');
fs.writeFileSync(csvFile, 'project,leaks,time_s,rss_mb,heap_mb,edge_num,code_lines,cg_algorithm\n');

let begin = true
const sdks :Sdk[] = [
    {
      "name": "ohosSdk",
      "path": "../sdk/default/openharmony/ets",
      "moduleName": ""
    },
    {
      "name": "hmsSdk",
      "path": "../sdk/default/hms/ets",
      "moduleName": ""
    }
  ]
for (const name of allPaths) {
        try {
            testPerformance(name);
        } catch (err) {
            console.error(name);
            console.error(err)
        }
}

debugger

function listFilesInDirectorySync(dirPath: string): void {
    const files = fs.readdirSync(dirPath);
    files.forEach(file => {
        try {
            if (file == '.git') {
                return;
            }
            const fullPath = path.join(dirPath, file);
            const finalFiles = fs.readdirSync(fullPath);
            finalFiles.forEach(ff => {
                allPaths.push(path.join(fullPath, ff));
            });
        } catch(err) {}
        
    });
}


function testPerformance(name: string) {
    const startTime = new Date().getTime();
    const startMemUsage = process.memoryUsage();

    const { leaks, edgeNum, codeLines, scene } = taintTest(name);

    const endTime = new Date().getTime();
    const endMemUsage = process.memoryUsage();
    const usedTime = ((endTime - startTime) / 1000).toFixed(2);
    const rssUsed = ((endMemUsage.rss - startMemUsage.rss) / (1024 * 1024)).toFixed(2);
    const heapUsed = ((endMemUsage.heapTotal - startMemUsage.heapTotal) / (1024 * 1024)).toFixed(2);

    // 原始格式输出（保持 a.py 兼容）
    const content = `${name} , ${leaks}\n`;
    fs.appendFileSync(outputFile, content, 'utf8');

    // CSV 性能数据输出
    const csvLine = `${name},${leaks},${usedTime},${rssUsed},${heapUsed},${edgeNum},${codeLines},${CG_ALGORITHM}\n`;
    fs.appendFileSync(csvFile, csvLine, 'utf8');
}


function taintTest(name: string): { leaks: number, edgeNum: number, codeLines: number, scene: Scene } {

    let config: SceneConfig = new SceneConfig();
    config.buildConfig(name, name, sdks);
    config.buildFromProjectDir(name);
    let scene = new Scene();
    scene.buildSceneFromProjectDir(config);
    scene.inferTypes();
    const creater = new DummyMainCreater(scene);
    creater.createDummyMain();
    const dummyMain = creater.getDummyMain();

    let ptaConfig = PointerAnalysisConfig.create(1, "./out");
    let pta = PointerAnalysis.pointerAnalysisForWholeProject(scene, ptaConfig);

    const problem = new TaintAnalysisChecker([...dummyMain.getCfg()!.getBlocks()][0].getStmts()[dummyMain.getParameters().length], dummyMain, pta);
    problem.addSinksFromJson("tests/resources/sinks.json");
    problem.addSourcesFromJson("tests/resources/sources.json");

    const solver = new TaintAnalysisSolver(problem, scene, pta, undefined, CG_ALGORITHM);
    solver.solve();

    const edgeNum = solver.getPathEdgeSet().size;
    let codeLines = 0;
    for (const file of scene.getFiles()) {
        codeLines += file.getCode().split(/\r\n|\r|\n/).length;
    }

    const o = problem.getOutcome();
    if (o.length < 1) {
        console.log('cannot find leak in ' + name);
    } else {
        const projectName = path.basename(name);
        const reportDir = 'out/reports';
        if (!fs.existsSync(reportDir)) {
            fs.mkdirSync(reportDir, { recursive: true });
        }
        ReportGenerator.generateHTML(o, path.join(reportDir, `${projectName}.html`));
    }
    return { leaks: o.length, edgeNum, codeLines, scene };
}
