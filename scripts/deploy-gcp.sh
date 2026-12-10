#!/usr/bin/env bash
# Deploy InterviewReady to Google Cloud: API -> Cloud Run, frontend -> Firebase Hosting.
#
#   PROJECT_ID=my-proj ./scripts/deploy-gcp.sh setup   # one-time; reads secrets from your shell env (see below)
#   PROJECT_ID=my-proj ./scripts/deploy-gcp.sh api     # build + deploy API (same as the push-to-main trigger)
#   PROJECT_ID=my-proj ./scripts/deploy-gcp.sh web     # build + deploy frontend
#
# setup needs: DATABASE_URL JWT_SECRET OPENAI_API_KEY RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
#   optional:  SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASS SMTP_FROM_EMAIL SMTP_FROM_NAME
# web optional: VITE_POSTHOG_KEY VITE_POSTHOG_HOST (VITE_API_URL defaults to the Cloud Run URL)
set -euo pipefail
cd "$(dirname "$0")/.."

: "${PROJECT_ID:?set PROJECT_ID}"
REGION="${REGION:-us-central1}"
SERVICE="${SERVICE:-interviewready-api}"
FRONTEND_ORIGIN="${FRONTEND_ORIGIN:-https://prepfinity.co}"
gcloud config set project "$PROJECT_ID" >/dev/null

secret() { # secret <id> <value> — create or add a new version
  if gcloud secrets describe "$1" >/dev/null 2>&1; then
    printf %s "$2" | gcloud secrets versions add "$1" --data-file=-
  else
    printf %s "$2" | gcloud secrets create "$1" --data-file=- --replication-policy=automatic
  fi
}

grant() { # grant <member> <role>
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="$1" --role="$2" --condition=None >/dev/null
}

case "${1:-}" in
setup)
  : "${DATABASE_URL:?}" "${JWT_SECRET:?}" "${OPENAI_API_KEY:?}" "${RAZORPAY_KEY_ID:?}" "${RAZORPAY_KEY_SECRET:?}" "${RAZORPAY_WEBHOOK_SECRET:?}"

  gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
  gcloud artifacts repositories describe app --location="$REGION" >/dev/null 2>&1 \
    || gcloud artifacts repositories create app --repository-format=docker --location="$REGION"

  secret database-url "$DATABASE_URL"
  secret jwt-secret "$JWT_SECRET"
  secret openai-api-key "$OPENAI_API_KEY"
  secret razorpay-key-secret "$RAZORPAY_KEY_SECRET"
  secret razorpay-webhook-secret "$RAZORPAY_WEBHOOK_SECRET"
  SECRETS="DATABASE_URL=database-url:latest,JWT_SECRET=jwt-secret:latest,OpenAI__ApiKey=openai-api-key:latest,Razorpay__KeySecret=razorpay-key-secret:latest,Razorpay__WebhookSecret=razorpay-webhook-secret:latest"
  ENV="Jwt__Issuer=InterviewPlatform,Jwt__Audience=InterviewPlatformUsers,Jwt__ExpirationInMinutes=15"
  ENV+=",Cors__AllowedOrigins__0=$FRONTEND_ORIGIN,Cors__AllowedOrigins__1=https://$PROJECT_ID.web.app,Cors__AllowedOrigins__2=https://$PROJECT_ID.firebaseapp.com"
  ENV+=",OpenAI__InterviewModel=gpt-4o,OpenAI__BulkModel=gpt-4o-mini,OpenAI__RealtimeModel=gpt-realtime,Razorpay__KeyId=$RAZORPAY_KEY_ID"
  if [[ -n "${SMTP_PASS:-}" ]]; then
    secret smtp-pass "$SMTP_PASS"
    SECRETS+=",Email__SmtpPass=smtp-pass:latest"
    ENV+=",Email__SmtpHost=${SMTP_HOST:?},Email__SmtpPort=${SMTP_PORT:-587},Email__SmtpUser=${SMTP_USER:?},Email__FromEmail=${SMTP_FROM_EMAIL:?},Email__FromName=${SMTP_FROM_NAME:-InterviewReady}"
  fi

  # Runtime identity: can read secrets, nothing else.
  gcloud iam service-accounts describe "api-runtime@$PROJECT_ID.iam.gserviceaccount.com" >/dev/null 2>&1 \
    || gcloud iam service-accounts create api-runtime --display-name="InterviewReady API runtime"
  RUNTIME_SA="api-runtime@$PROJECT_ID.iam.gserviceaccount.com"
  grant "serviceAccount:$RUNTIME_SA" roles/secretmanager.secretAccessor

  # Cloud Build runs as the default compute SA on new projects; let it push images and deploy.
  BUILD_SA="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')-compute@developer.gserviceaccount.com"
  for role in roles/run.admin roles/iam.serviceAccountUser roles/artifactregistry.writer roles/logging.logWriter; do
    grant "serviceAccount:$BUILD_SA" "$role"
  done

  # Create the service with full config on a placeholder image; `api` then swaps in the real one.
  # ponytail: max-instances=1 keeps the in-memory rate limiter correct without paid Redis; raise it once Redis is back.
  gcloud run deploy "$SERVICE" --region "$REGION" \
    --image us-docker.pkg.dev/cloudrun/container/hello \
    --service-account "$RUNTIME_SA" --allow-unauthenticated \
    --network default --subnet default --vpc-egress private-ranges-only \
    --min-instances 0 --max-instances 1 --memory 512Mi --cpu 1 \
    --set-env-vars "$ENV" --set-secrets "$SECRETS"

  firebase projects:addfirebase "$PROJECT_ID" 2>/dev/null || true
  "$0" api
  ;;
api)
  gcloud builds submit --config cloudbuild.yaml --substitutions "_REGION=$REGION,_SERVICE=$SERVICE" .
  gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)'
  ;;
web)
  VITE_API_URL="${VITE_API_URL:-$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')}"
  (cd client && npm ci && VITE_API_URL="$VITE_API_URL" npm run build && firebase deploy --only hosting --project "$PROJECT_ID")
  ;;
*)
  sed -n 2,11p "$0"; exit 1 ;;
esac
