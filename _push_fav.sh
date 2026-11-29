#!/usr/bin/env bash
set -euo pipefail
cd "/c/Users/Simon/Downloads/zombie web"

# Don't stage helper scripts / secrets / huge media
git add images/favcion.png images/favcion_52x52.png images/favicon.png favicon.ico js/zombie-store.js
git add -- '*.html' || true
git add .gitignore .vercelignore vercel.json package.json .env.example api 2>/dev/null || true

export GIT_AUTHOR_NAME=trxmzzdc01-jpg
export GIT_AUTHOR_EMAIL=trxmzzdc01-jpg@users.noreply.github.com
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

git status --short | head -40
git commit -m "Swap favicon to purple Z and force EUR pricing display." || echo "NO_COMMIT"
git push origin main
npx --yes vercel --prod --yes
echo DONE
