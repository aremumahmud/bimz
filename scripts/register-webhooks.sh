#!/usr/bin/env bash
# Register Shopify webhooks that drive the journey (spec §23).
# Prereqs in .env.local: SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_API_TOKEN.
# Pass your public base URL as $1 (e.g. https://bimzhair.com or an ngrok URL).
set -euo pipefail
BASE_URL="${1:?Usage: register-webhooks.sh <public-base-url>}"
ADMIN=$(grep '^SHOPIFY_ADMIN_API_TOKEN=' .env.local | cut -d= -f2-)
DOMAIN=$(grep '^SHOPIFY_STORE_DOMAIN=' .env.local | cut -d= -f2-)
VER=$(grep '^SHOPIFY_API_VERSION=' .env.local | cut -d= -f2- || echo 2024-10)
CALLBACK="$BASE_URL/api/webhooks/shopify"

sub () {
  local TOPIC="$1"
  curl -s -X POST "https://$DOMAIN/admin/api/$VER/graphql.json" \
    -H "X-Shopify-Access-Token: $ADMIN" -H "Content-Type: application/json" \
    -d "{\"query\":\"mutation{ webhookSubscriptionCreate(topic: $TOPIC, webhookSubscription:{callbackUrl:\\\"$CALLBACK\\\", format: JSON}){ webhookSubscription{ id } userErrors{ message } } }\"}"
  echo " <- $TOPIC"
}

sub ORDERS_CREATE
sub ORDERS_PAID
sub ORDERS_FULFILLED
sub FULFILLMENTS_UPDATE
echo "Done. These are signed with the app's client secret (SHOPIFY_APP_CLIENT_SECRET), which the webhook route accepts."
