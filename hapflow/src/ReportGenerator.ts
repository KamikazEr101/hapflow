import * as fs from 'fs';
import { TaintFact } from './TaintFact';

export class ReportGenerator {
    public static generateHTML(outcomes: TaintFact[], outputPath: string): void {
        const leakCount = outcomes.length;
        const leaksHTML = outcomes.map((fact, idx) => {
            const path = fact.getPath();
            const stepInfos = path.map(stmt => {
                const pos = stmt.getOriginPositionInfo();
                const lineNo = pos.getLineNo();
                const colNo = pos.getColNo();
                const method = stmt.getCfg()?.getDeclaringMethod();
                const arkFile = method?.getDeclaringArkFile();
                const fileName = arkFile?.getName() ?? 'unknown';
                const methodName = method?.getName() ?? 'unknown';
                const stmtText = stmt.toString();
                return { stmt, arkFile, fileName, methodName, lineNo, colNo, stmtText };
            });
            const lineCounts = new Map<string, number>();
            for (const info of stepInfos) {
                if (info.lineNo > 0) {
                    const key = `${info.fileName}:${info.lineNo}`;
                    lineCounts.set(key, (lineCounts.get(key) ?? 0) + 1);
                }
            }
            const lineSeen = new Map<string, number>();

            const stepsHTML = stepInfos.map((info, stepIdx) => {
                const { stmt, arkFile, fileName, methodName, lineNo, colNo, stmtText } = info;
                const snippet = buildSourceSnippet(arkFile?.getCode(), lineNo, 2);
                let irNote = '';
                if (lineNo > 0) {
                    const key = `${fileName}:${lineNo}`;
                    const total = lineCounts.get(key) ?? 0;
                    if (total > 1) {
                        const index = (lineSeen.get(key) ?? 0) + 1;
                        lineSeen.set(key, index);
                        irNote = buildIrNote(stmtText, index, total);
                    }
                }

                const isSource = stepIdx === 0;
                const isSink = stepIdx === path.length - 1;
                let label = '';
                if (isSource) label = '<span class="tag source">SOURCE</span>';
                else if (isSink) label = '<span class="tag sink">SINK</span>';

                const codeHtml = snippet ? snippet : `<pre class="stmt-code">${escapeHTML(stmtText)}</pre>`;

                return `<div class="step">
                    <div class="step-header">
                        <span class="step-num">#${stepIdx + 1}</span>
                        ${label}
                        <span class="location">${escapeHTML(fileName)}:${lineNo}:${colNo}</span>
                        <span class="method">in ${escapeHTML(methodName)}</span>
                    </div>
                    <div class="code-row">
                        ${codeHtml}
                        ${irNote}
                    </div>
                </div>`;
            }).join('\n');

            const firstStmt = path[0];
            const lastStmt = path[path.length - 1];
            const sourceInfo = getStmtInfo(firstStmt);
            const sinkInfo = getStmtInfo(lastStmt);

            return `<div class="leak">
                <div class="leak-header" onclick="this.parentElement.classList.toggle('expanded')">
                    <span class="leak-id">Leak #${idx + 1}</span>
                    <span class="leak-summary">${escapeHTML(sourceInfo)} &#8594; ${escapeHTML(sinkInfo)}</span>
                    <span class="leak-steps">${path.length} steps</span>
                    <span class="expand-icon">&#9660;</span>
                </div>
                <div class="leak-detail">
                    ${stepsHTML}
                </div>
            </div>`;
        }).join('\n');

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>HapFlow Taint Analysis Report</title>
<style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f5f5; color: #333; padding: 24px; }
    .header { background: #1a1a2e; color: #fff; padding: 24px 32px; border-radius: 8px; margin-bottom: 24px; }
    .header h1 { font-size: 24px; margin-bottom: 8px; }
    .header .summary { font-size: 14px; color: #aaa; }
    .summary-cards { display: flex; gap: 16px; margin-bottom: 24px; }
    .card { background: #fff; border-radius: 8px; padding: 20px 24px; flex: 1; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .card .card-num { font-size: 32px; font-weight: 700; }
    .card .card-label { font-size: 13px; color: #888; margin-top: 4px; }
    .card.danger .card-num { color: #e74c3c; }
    .leak { background: #fff; border-radius: 8px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow: hidden; }
    .leak-header { display: flex; align-items: center; gap: 12px; padding: 14px 20px; cursor: pointer; user-select: none; }
    .leak-header:hover { background: #f9f9f9; }
    .leak-id { font-weight: 700; color: #e74c3c; min-width: 70px; }
    .leak-summary { flex: 1; font-size: 13px; color: #555; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .leak-steps { font-size: 12px; color: #999; }
    .expand-icon { font-size: 12px; color: #999; transition: transform 0.2s; }
    .leak.expanded .expand-icon { transform: rotate(180deg); }
    .leak-detail { display: none; padding: 0 20px 16px; }
    .leak.expanded .leak-detail { display: block; }
    .step { border-left: 3px solid #ddd; padding: 8px 0 8px 16px; margin-bottom: 4px; }
    .step:first-child { border-left-color: #2ecc71; }
    .step:last-child { border-left-color: #e74c3c; }
    .step-header { display: flex; align-items: center; gap: 8px; font-size: 13px; }
    .step-num { font-weight: 700; color: #888; min-width: 28px; }
    .location { color: #2980b9; }
    .method { color: #888; }
    .tag { font-size: 11px; font-weight: 700; padding: 1px 6px; border-radius: 3px; }
    .tag.source { background: #d5f5e3; color: #27ae60; }
    .tag.sink { background: #fadbd8; color: #c0392b; }
    .stmt-code { font-family: 'Fira Code', 'Consolas', monospace; font-size: 12px; background: #f8f9fa; padding: 6px 10px; border-radius: 4px; margin-top: 4px; overflow-x: auto; white-space: pre-wrap; word-break: break-all; }
    .code-row { display: flex; gap: 12px; align-items: flex-start; }
    .code-row .stmt-code { margin-top: 6px; flex: 1; }
    .code-block { font-family: 'Fira Code', 'Consolas', monospace; font-size: 12px; background: #f8f9fa; border-radius: 4px; margin-top: 6px; overflow-x: auto; flex: 1; }
    .code-line { display: grid; grid-template-columns: 52px 1fr; gap: 8px; padding: 2px 10px; white-space: pre; }
    .code-line .ln { color: #999; text-align: right; user-select: none; }
    .code-line .code { color: #2c3e50; }
    .code-line.hit { background: #fff2b3; }
    .ir-note { min-width: 240px; max-width: 40%; background: #fff; border: 1px solid #eee; border-left: 3px solid #c0c0c0; border-radius: 4px; margin-top: 6px; padding: 6px 8px; }
    .ir-badge { font-size: 11px; font-weight: 700; color: #666; display: inline-block; margin-bottom: 4px; }
    .ir-text { font-family: 'Fira Code', 'Consolas', monospace; font-size: 12px; color: #555; white-space: pre-wrap; word-break: break-word; }
</style>
</head>
<body>
    <div class="header">
        <h1>HapFlow Taint Analysis Report</h1>
        <div class="summary">Generated at ${new Date().toLocaleString()}</div>
    </div>
    <div class="summary-cards">
        <div class="card danger">
            <div class="card-num">${leakCount}</div>
            <div class="card-label">Leaks Detected</div>
        </div>
    </div>
    ${leaksHTML}
</body>
</html>`;

        const dir = outputPath.substring(0, outputPath.lastIndexOf('/'));
        if (dir && !fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(outputPath, html, 'utf8');
        console.log(`Report generated: ${outputPath}`);
    }
}

function escapeHTML(str: string): string {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getStmtInfo(stmt: import('@ArkAnalyzer/src/core/base/Stmt').Stmt): string {
    const pos = stmt.getOriginPositionInfo();
    const fileName = stmt.getCfg()?.getDeclaringMethod()?.getDeclaringArkFile()?.getName() ?? 'unknown';
    return `${fileName}:${pos.getLineNo()}`;
}

function buildSourceSnippet(code: string | undefined, lineNo: number, contextLines: number): string | null {
    if (!code || lineNo <= 0) {
        return null;
    }
    const lines = code.split(/\r\n|\r|\n/);
    const targetIdx = lineNo - 1;
    if (targetIdx < 0 || targetIdx >= lines.length) {
        return null;
    }
    const startIdx = Math.max(0, targetIdx - contextLines);
    const endIdx = Math.min(lines.length - 1, targetIdx + contextLines);
    const snippetLines: string[] = [];
    for (let i = startIdx; i <= endIdx; i++) {
        const isHit = i === targetIdx;
        const lineLabel = String(i + 1).padStart(4, ' ');
        const codeText = escapeHTML(lines[i]);
        snippetLines.push(
            `<div class="code-line${isHit ? ' hit' : ''}"><span class="ln">${lineLabel}</span><span class="code">${codeText}</span></div>`
        );
    }
    return `<div class="code-block">${snippetLines.join('')}</div>`;
}

function buildIrNote(stmtText: string, index: number, total: number): string {
    return `<div class="ir-note"><div class="ir-badge">IR ${index}/${total}</div><div class="ir-text">${escapeHTML(stmtText)}</div></div>`;
}
