**注意：**目前项目是**改进**过后的Artifacts

整个复现与改进的过程与结果已归档与 `./results` 文件夹下

由于SDK文件夹存在大量单一文件，并且打成压缩包后大小也高达2.2GB, GIT上传会很慢，于是请自行把sdk目录放到项目根目录下。



以下是 原Artifact README 内容

HapFlow - Taint Analysis Framework for OpenHarmony
This document is designed to help reviewers quickly understand and verify HapFlow, the taint analysis framework proposed in this paper.

This submission package includes the following core folders that collectively form our analysis environment:

- **arkanalyzer**: This is the foundation of our analysis tools, a static analysis framework based on TypeScript. HapFlow extends this foundation to perform precise taint analysis for OpenHarmony applications.
- **hapflow**: This contains the core source code for the taint analysis tool discussed in the paper. All analysis logic, the list of source/sink APIs, and test scripts are located in this directory.
- **HapBench**: This is a test case suite we built specifically for the OpenHarmony ecosystem. It includes a series of real-world or simulated HAP (Harmony Application Package) projects used to evaluate the effectiveness and accuracy of our taint analysis tool.
- **sdk**: This folder contains key files from the OpenHarmony SDK. These files are used to parse and identify APIs in the project code, serving as the input for our source/sink API identification process.

To run our tool, please ensure your system has the following installed:

* **Node.js** (version 16.x or higher)
* **npm**
* **TypeScript**

Once these are installed, navigate to the `arkanalyzer` and `hapflow` directories and run `npm install` to install the dependencies.

If you want to run a taint analysis on a specific project, please edit the `hapflow/tests/RealAppTest.ts` file. The `hapflow/tests/resources/ifdsTestConfig.json` file is the configuration file for the project's execution. In this file, you can specify the target application directory using targetProjectDirectory and the used SDK directory using sdks. The analysis results can be inspected during debugging. Taking `hapflow/tests/RealAppTest.ts` as an example, the results are obtained via const `o = problem.getOutcome()` on line 49, where the detected taint flows are recorded.

Within the `hapflow/tests/RealAppTest.ts` file, when constructing the `TaintAnalysisChecker`, you can choose to enable or disable pointer analysis via parameters. Setting the third parameter to a constructed pta enables it; not passing a parameter or passing undefined disables it.

In the `hapflow/src/DataflowSolver.ts` file's `init` function, you can select the base call graph algorithm to use (CHA or RTA). The results in some scenarios may differ depending on the chosen base call graph algorithm, such as virtual dispatch for parent and child classes.

The files `sources.json` and `sinks.json` located in `hapflow/tests/resources/` contain the currently configured list of Source and Sink APIs. Users can modify these files according to their specific requirements.

If you wish to perform a batch analysis on all test cases in `HapBench` to reproduce our experimental results, you can directly run the batch test script `hapflow/tests/BenchTest.ts`.