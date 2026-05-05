#!/bin/bash
# run_node_comparison.sh
# Purpose: Test multiple Node.js (via nvm) and TypeScript versions,
#          run BenchTest for each combination, and collect results.
# Usage: bash run_node_comparison.sh
# Requirements:
#   - nvm installed with the target node versions already available
#   - Python 3 available for result comparison
#   - Run from Git Bash or WSL in the project root (d:/Projects/hapflow)

set -e

# ────────────────────────────────────────────
# Pre-flight: detect VMware HGFS mount and relocate
# /mnt/hgfs/ (VMware HGFS) cannot reliably transfer binary tarballs.
# Run from native Linux filesystem instead.
# ────────────────────────────────────────────
SCRIPT_PATH="$(cd "$(dirname "$0")" && pwd)/$(basename "$0")"
if echo "$SCRIPT_PATH" | grep -q "^/mnt/hgfs/"; then
    LOCAL_DIR="$HOME/hapflow_local"
    SOURCE_DIR="$(dirname "$SCRIPT_PATH")"
    echo "[INFO] Detected VMware HGFS mount. Project must run from native filesystem."
    echo "[INFO] Syncing project source code to: $LOCAL_DIR"
    echo "[INFO] This may take a few minutes. Verbose progress enabled:"
    rsync -a -v --info=progress2 \
          --exclude='node_modules' \
          --exclude='.git' \
          --exclude='dist' \
          --exclude='build' \
          --exclude='.idea' \
          "$SOURCE_DIR/" "$LOCAL_DIR/"
    echo ""
    echo "[DONE] Copy complete. Please run the following commands to continue:"
    echo ""
    echo "    cd $LOCAL_DIR"
    echo "    bash run_node_comparison.sh"
    echo ""
    exit 0
fi

# ────────────────────────────────────────────
# Configuration: versions to test
# ────────────────────────────────────────────
HAPFLOW_ROOT="$(cd "$(dirname "$0")" && pwd)"
HAPFLOW_DIR="$HAPFLOW_ROOT/hapflow"
ARKANALYZER_DIR="$HAPFLOW_ROOT/arkanalyzer"
OUT_DIR="$HAPFLOW_DIR/out"
RESULTS_DIR="$HAPFLOW_ROOT/node_version_results"

# Node.js versions to test (1D Matrix of LTS versions)
NODE_VERSIONS=("18" "20" "22" "24")

# ts-node version (pinned)
TSNODE_VERSION="10.9.2"

mkdir -p "$RESULTS_DIR"

# ────────────────────────────────────────────
# Load nvm
# ────────────────────────────────────────────
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
    source "$NVM_DIR/nvm.sh"
else
    echo "[ERROR] nvm not found. Please install nvm first."
    exit 1
fi

# ────────────────────────────────────────────
# Helper: install arkanalyzer deps (only needs to be done once per Node version)
# ────────────────────────────────────────────
install_arkanalyzer() {
    echo "[ark] Installing arkanalyzer dependencies..."
    echo "[ark] NOTE: Fetching ohos-typescript from gitee.com first..."
    cd "$ARKANALYZER_DIR"
    rm -rf node_modules package-lock.json
    
    # npm will fail if the local tarball doesn't exist BEFORE postinstall runs.
    # We must manually run the script that downloads it first.
    node script/npmInstall.js
    
    npm install
}

# ────────────────────────────────────────────
# Helper: install hapflow deps with a specific TS version
# ────────────────────────────────────────────
install_hapflow() {
    echo "[hap] Installing hapflow dependencies..."
    cd "$HAPFLOW_DIR"
    rm -rf node_modules
    npm install
    # Ensure ts-node and types are available
    npm install --save-dev "ts-node@${TSNODE_VERSION}" "@types/node"
}

# ────────────────────────────────────────────
# Main loop: run experiment for each Node version
# ────────────────────────────────────────────
for NODE_VER in "${NODE_VERSIONS[@]}"; do
    echo ""
    echo "================================================"
    echo "  Testing Node.js $NODE_VER"
    echo "================================================"
    nvm use "$NODE_VER"
    echo "Node: $(node -v)  npm: $(npm -v)"

    # arkanalyzer deps (fetches ohos-typescript from Gitee)
    install_arkanalyzer

    # hapflow deps
    install_hapflow

    COMBO="node${NODE_VER}"

    # Clear previous output
    mkdir -p "$OUT_DIR"
    > "$OUT_DIR/BenchOutput.txt"

    # Run BenchTest
    echo "Running BenchTest..."
    cd "$HAPFLOW_DIR"
    npx ts-node -r tsconfig-paths/register --transpile-only tests/BenchTest.ts || {
        echo "[WARN] BenchTest failed for Node $NODE_VER, skipping."
        echo "FAILED" > "$RESULTS_DIR/BenchOutput_${COMBO}.txt"
        continue
    }

    # Save results
    RESULT_FILE="$RESULTS_DIR/BenchOutput_${COMBO}.txt"
    cp "$OUT_DIR/BenchOutput.txt" "$RESULT_FILE"
    echo "Result saved: $RESULT_FILE"

    if [ -f "$OUT_DIR/BenchPerformance.csv" ]; then
        cp "$OUT_DIR/BenchPerformance.csv" "$RESULTS_DIR/BenchPerformance_${COMBO}.csv"
    fi
done

echo ""
echo "================================================"
echo "  All combinations done. Generating comparison..."
echo "================================================"
cd "$HAPFLOW_ROOT"
python a.py --mode compare_nodes --results-dir "$RESULTS_DIR"
