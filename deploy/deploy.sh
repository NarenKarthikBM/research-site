#!/usr/bin/env bash
# Build and deploy the site to AWS Amplify (manual deployment, no Git connection).
# Usage: deploy/deploy.sh            (creates the app on first run, then redeploys)
set -euo pipefail
cd "$(dirname "$0")/.."
PROFILE="${AWS_PROFILE_NAME:-default}"
REGION="${AWS_REGION_NAME:-ap-south-1}"
APP_NAME="naren-research-site"
BRANCH="main"
AWS=(aws --profile "$PROFILE" --region "$REGION")

npm run check

APP_ID=$("${AWS[@]}" amplify list-apps --query "apps[?name=='$APP_NAME'].appId | [0]" --output text)
if [[ "$APP_ID" == "None" || -z "$APP_ID" ]]; then
  APP_ID=$("${AWS[@]}" amplify create-app --name "$APP_NAME" --platform WEB \
    --description "Academic research homepage (Astro static build)" \
    --custom-headers "$(cat deploy/customHttp.yml)" \
    --custom-rules '[{"source":"/<*>","target":"/404.html","status":"404-200"}]' \
    --query 'app.appId' --output text)
  "${AWS[@]}" amplify create-branch --app-id "$APP_ID" --branch-name "$BRANCH" --stage PRODUCTION >/dev/null
  echo "Created app $APP_ID"
else
  "${AWS[@]}" amplify update-app --app-id "$APP_ID" \
    --custom-headers "$(cat deploy/customHttp.yml)" \
    --custom-rules '[{"source":"/<*>","target":"/404.html","status":"404-200"}]' >/dev/null
fi

ZIP="$(mktemp -d)/site.zip"
(cd dist && zip -qr "$ZIP" .)
read -r JOB_ID URL < <("${AWS[@]}" amplify create-deployment --app-id "$APP_ID" --branch-name "$BRANCH" \
  --query '[jobId,zipUploadUrl]' --output text)
curl -sf -X PUT -H "Content-Type: application/zip" --upload-file "$ZIP" "$URL"
"${AWS[@]}" amplify start-deployment --app-id "$APP_ID" --branch-name "$BRANCH" --job-id "$JOB_ID" >/dev/null
for _ in $(seq 1 60); do
  S=$("${AWS[@]}" amplify get-job --app-id "$APP_ID" --branch-name "$BRANCH" --job-id "$JOB_ID" --query 'job.summary.status' --output text)
  echo "job $JOB_ID: $S"
  [[ "$S" == "SUCCEED" ]] && break
  [[ "$S" == "FAILED" || "$S" == "CANCELLED" ]] && exit 1
  sleep 5
done
echo "Deployed: https://$BRANCH.$APP_ID.amplifyapp.com/"
