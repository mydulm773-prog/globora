#!/data/data/com.termux/files/usr/bin/bash
set -euo pipefail

echo "GLOBORA development environment setup (Termux)"
if ! command -v pkg >/dev/null 2>&1; then
  echo "ERROR: This script must run inside Termux."
  exit 1
fi

pkg update -y
pkg upgrade -y
pkg install -y git nodejs-lts openjdk-17 python clang cmake make pkg-config zip unzip curl wget nano gh

echo
echo "Installed tool versions:"
git --version
node --version
npm --version
java -version
python --version
clang --version | head -n 1
gh --version | head -n 1

echo
echo "Checking GLOBORA workspace..."
if [ -d "$HOME/GLOBORA-WORK/globora/.git" ]; then
  cd "$HOME/GLOBORA-WORK/globora"
elif [ -d "$HOME/globora/.git" ]; then
  cd "$HOME/globora"
else
  mkdir -p "$HOME/GLOBORA-WORK"
  cd "$HOME/GLOBORA-WORK"
  git clone https://github.com/mydulm773-prog/globora.git
  cd globora
fi

echo
echo "Installing JavaScript project dependencies..."
if [ -f package-lock.json ]; then
  npm ci
else
  npm install
fi

echo
echo "Checking project tests..."
npm test

echo
echo "Setup finished. Run 'npm run dev' to start the web app locally."
echo "Android APK and Windows installer builds are handled by GitHub Actions."
echo "Do not paste API keys, passwords, or signing secrets into chat or source files."
