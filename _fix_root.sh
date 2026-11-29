#!/usr/bin/env bash
set -euo pipefail
cd "/c/Users/Simon/Downloads/zombie web"

export GIT_AUTHOR_NAME=trxmzzdc01-jpg
export GIT_AUTHOR_EMAIL=trxmzzdc01-jpg@users.noreply.github.com
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

git add -A
git reset HEAD -- .env .env.local _fix_root.sh _push_fav.sh _redeploy.sh _git_push.sh _vercel_setup.sh _vercel_env.sh 2>/dev/null || true
git status --short | head -25
git commit -m "Resolve Vercel api/ filename conflicts; serve static root."
git push origin main
npx --yes vercel --prod --yes
echo DONE
