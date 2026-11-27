#!/usr/bin/env bash
set -euo pipefail
cd "/c/Users/Simon/Downloads/zombie web"

echo 'api/_kmz-user.json' >> .gitignore
git rm -r --cached 'api/_kmz-user.json' 2>/dev/null || true
git add -A

export GIT_AUTHOR_NAME="${GIT_AUTHOR_NAME:-trxmzzdc01-jpg}"
export GIT_AUTHOR_EMAIL="${GIT_AUTHOR_EMAIL:-trxmzzdc01-jpg@users.noreply.github.com}"
export GIT_COMMITTER_NAME="$GIT_AUTHOR_NAME"
export GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"

git commit -m "Initial Zombie storefront — Vercel-ready static site with Komerza API routes."

git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/trxmzzdc01-jpg/zombie-web.git"

echo "Remotes:"
git remote -v
echo "Commit:"
git log -1 --oneline
echo "DONE_COMMIT"
