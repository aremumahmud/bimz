#!/usr/bin/env bash
# Create the `bimz` product metafield DEFINITIONS with Storefront read access.
# Idempotent-ish: re-running returns a "already taken" userError per key (safe).
# Values are filled per-product (Shopify admin bulk editor or a separate script).
#
# Usage: run from repo root with SHOPIFY_ADMIN_API_TOKEN + SHOPIFY_STORE_DOMAIN in .env.local
set -euo pipefail
ADMIN=$(grep '^SHOPIFY_ADMIN_API_TOKEN=' .env.local | cut -d= -f2-)
DOMAIN=$(grep '^SHOPIFY_STORE_DOMAIN=' .env.local | cut -d= -f2-)
VER=$(grep '^SHOPIFY_API_VERSION=' .env.local | cut -d= -f2- || echo 2024-10)

def () {
  local NAME="$1" KEY="$2" TYPE="$3"
  curl -s -X POST "https://$DOMAIN/admin/api/$VER/graphql.json" \
    -H "X-Shopify-Access-Token: $ADMIN" -H "Content-Type: application/json" \
    -d "{\"query\":\"mutation{ metafieldDefinitionCreate(definition:{name:\\\"$NAME\\\",namespace:\\\"bimz\\\",key:\\\"$KEY\\\",type:\\\"$TYPE\\\",ownerType:PRODUCT,access:{storefront:PUBLIC_READ}}){ createdDefinition{ id } userErrors{ field message } } }\"}"
  echo
}

def "Match" "match" "single_line_text_field"
def "Why it suits" "why" "multi_line_text_field"
def "Considerations" "cons" "multi_line_text_field"
def "Match confidence" "conf" "single_line_text_field"
def "Colour" "colour" "single_line_text_field"
def "Texture" "texture" "single_line_text_field"
