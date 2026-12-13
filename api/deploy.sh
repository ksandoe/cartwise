#!/usr/bin/env bash
# Deploy the CartWise API to AWS Lambda + API Gateway (HTTP API).
#
# The standard `serverless deploy` path is kept in serverless.yml for reference,
# but this script performs the same result with plain AWS CLI calls because the
# deploy IAM user cannot create/tag/write the S3 deployment bucket that
# CloudFormation requires. Everything here uses inline zip upload (no S3).
#
# Usage (from the api/ directory):
#   ./deploy.sh            # package + update the existing function
#   ./deploy.sh --init     # first run: create function + API Gateway wiring
#
# Prerequisites: aws CLI configured, .env populated with SUPABASE_URL and
# SUPABASE_SERVICE_ROLE_KEY.

set -euo pipefail
cd "$(dirname "$0")"

FUNCTION_NAME="cartwise-api-dev-api"
REGION="us-east-1"
RUNTIME="nodejs22.x"          # >=22 required: @supabase/supabase-js needs native WebSocket
HANDLER="src/handler.handler"
ROLE_ARN="arn:aws:iam::501517924477:role/dash350-api-dev-us-east-1-lambdaRole"
API_NAME="cartwise-api"
STAGE='$default'
PKG_DIR=".deploy/pkg"
ZIP="api.zip"

echo "==> Packaging"
rm -rf "$PKG_DIR" "$ZIP"
mkdir -p "$PKG_DIR"
cp -r src package.json "$PKG_DIR"/
(cd "$PKG_DIR" && npm install --omit=dev --no-audit --no-fund --loglevel=error)
# real zip required (PowerShell works on Windows; use zip elsewhere)
if command -v zip >/dev/null 2>&1; then
  (cd "$PKG_DIR" && zip -qr "../../$ZIP" .)
else
  powershell -NoProfile -Command "Compress-Archive -Path '.deploy/pkg/*' -DestinationPath 'api.zip' -Force"
fi

# env vars for Lambda (reads .env without echoing secrets)
python - <<'PY'
import json
env = {}
for line in open('.env'):
    if '=' in line:
        k, v = line.split('=', 1)
        if k.strip() in ('SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'):
            env[k.strip()] = v.strip()
json.dump({'Variables': env}, open('.deploy/env.json', 'w'))
print('env.json keys:', ', '.join(env))
PY

if [ "${1:-}" = "--init" ]; then
  echo "==> Creating function (first deploy)"
  aws lambda create-function \
    --function-name "$FUNCTION_NAME" \
    --runtime "$RUNTIME" --role "$ROLE_ARN" --handler "$HANDLER" \
    --zip-file "fileb://$ZIP" --timeout 29 --memory-size 512 \
    --output text --query 'FunctionArn'
else
  echo "==> Updating function code"
  aws lambda update-function-code \
    --function-name "$FUNCTION_NAME" --zip-file "fileb://$ZIP" \
    --output text --query 'CodeSha256'
fi

echo "==> Updating configuration"
aws lambda update-function-configuration \
  --function-name "$FUNCTION_NAME" \
  --runtime "$RUNTIME" --handler "$HANDLER" \
  --timeout 29 --memory-size 512 \
  --environment "file://$PWD/.deploy/env.json" \
  --output text --query 'LastModified'

if [ "${1:-}" = "--init" ]; then
  echo "==> Creating HTTP API + wiring"
  API_ID=$(aws apigatewayv2 create-api --name "$API_NAME" --protocol-type HTTP \
    --output text --query 'ApiId')
  INTEG_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" \
    --integration-type AWS_PROXY --integration-method POST \
    --integration-uri "arn:aws:lambda:$REGION:501517924477:function:$FUNCTION_NAME" \
    --payload-format-version 2.0 --output text --query 'IntegrationId')
  aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$STAGE" \
    --target "integrations/$INTEG_ID" --output text --query 'RouteId'
  aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name "$STAGE" \
    --auto-deploy --output text --query 'StageName'
  aws lambda add-permission --function-name "$FUNCTION_NAME" \
    --statement-id apigateway-invoke --action lambda:InvokeFunction \
    --principal apigateway.amazonaws.com \
    --source-arn "arn:aws:execute-api:$REGION:501517924477:$API_ID/*" \
    --output text --query 'Statement'
  echo "API endpoint: https://$API_ID.execute-api.$REGION.amazonaws.com"
fi

echo "==> Done. Test: curl https://<api-id>.execute-api.$REGION.amazonaws.com/api/products"
