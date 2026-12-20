#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

echo "GLOBORA development environment setup (Termux)"
if ! command -v pkg >/dev/null 2>&1; then
  echo "ERROR: This script must run inside Termux."
  exit 1
fi

# Keep the setup inside the repository from which this script was launched.
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

pkg update -y
pkg upgrade -y
pkg install -y git nodejs-lts openjdk-21 python clang cmake make pkg-config zip unzip curl wget nano gh

echo
echo "Installed tool versions:"
git --version
node --version
npm --version
java -version
python --version
clang --version | head -n 1
gh --version | head -n 1

cd "$REPO_DIR"
echo
echo "Installing GLOBORA Office dependencies in: $REPO_DIR"
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo
echo "Checking project tests..."
npm test

echo
echo "Setup finished. Run 'npm run dev' from this directory to start the web app locally."
echo "Android APK and Windows installer builds are handled by GitHub Actions."
echo "Do not paste API keys, passwords, or signing secrets into chat or source files."
