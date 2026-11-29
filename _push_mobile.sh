#!/usr/bin/env bash
set -euo pipefail
cd "/c/Users/Simon/Downloads/zombie web"

export GIT_AUTHOR_NAME=trxmzzdc01-jpg
export GIT_AUTHOR_EMAIL=trxmzzdc01-jpg@users.noreply.github.com
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

git add css/zombie-mobile.css js/zombie-store.js
git add -- '*.html' || true
git reset HEAD -- .env .env.local _*.sh 2>/dev/null || true

git status --short | head -25
git commit -m "Fix phone layout: hide hero off-home, shrink reviews + Komerza embed."
git push origin main
npx --yes vercel --prod --yes
echo DONE
