#!/bin/bash

# CartWise API Smoke Test
# Tests basic API endpoints to verify the server is running correctly.
#
# Usage:
#   BASE_URL=http://localhost:3000 ./tests/smoke.sh
#   TEST_TOKEN=<supabase-access-token> ./tests/smoke.sh   # also tests auth routes
#
# Product endpoints are public. Saved/preferences/buckets endpoints require a
# Supabase access token (grab one by signing in, or skip with no TEST_TOKEN).

BASE_URL="${BASE_URL:-http://localhost:3000}"
TEST_TOKEN="${TEST_TOKEN:-}"
PASS_COUNT=0
FAIL_COUNT=0

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Function to test an endpoint
# Usage: test_endpoint "METHOD" "PATH" "EXPECTED_STATUS" ["BODY"]
test_endpoint() {
    local method="$1"
    local path="$2"
    local expected_status="$3"
    local body="$4"
    local url="${BASE_URL}${path}"

    echo -n "Testing ${method} ${path}... "

    local args=(-s -w "\n%{http_code}" -X "$method" -H "Content-Type: application/json")
    if [ -n "$TEST_TOKEN" ]; then
        args+=(-H "Authorization: Bearer ${TEST_TOKEN}")
    fi
    if [ -n "$body" ]; then
        args+=(-d "$body")
    fi

    response=$(curl "${args[@]}" "$url" 2>/dev/null)

    # Extract status code (last line)
    status_code=$(echo "$response" | tail -n1)
    response_body=$(echo "$response" | sed '$d')

    if [ "$status_code" = "$expected_status" ]; then
        echo -e "${GREEN}PASS${NC} (Status: $status_code)"
        ((PASS_COUNT++))
        return 0
    else
        echo -e "${RED}FAIL${NC} (Expected: $expected_status, Got: $status_code)"
        echo "  Response: $response_body"
        ((FAIL_COUNT++))
        return 1
    fi
}

test_get() {
    test_endpoint "GET" "$1" "${2:-200}"
}

test_post() {
    test_endpoint "POST" "$1" "$2" "${3:-201}"
}

test_put() {
    test_endpoint "PUT" "$1" "$2" "${3:-200}"
}

echo "=========================================="
echo "CartWise API Smoke Test"
echo "Base URL: $BASE_URL"
echo "=========================================="
echo ""

echo "--- Health ---"
test_get "/health" 200

echo ""
echo "--- Public product endpoints ---"
test_get "/api/products" 200
test_get "/api/products?q=oat" 200
test_get "/api/products?q=milk&excludeAllergens=dairy" 200

echo ""
if [ -n "$TEST_TOKEN" ]; then
    # Resolve a real product id for the dependent tests
    PRODUCT_ID=$(curl -s "${BASE_URL}/api/products?q=oat" | python -c "import sys,json;print(json.load(sys.stdin)['data'][0]['id'])" 2>/dev/null)
    if [ -n "$PRODUCT_ID" ]; then
        test_get "/api/products/${PRODUCT_ID}" 200
        test_get "/api/products/${PRODUCT_ID}/alternatives" 200
    fi

    echo ""
    echo "--- Authenticated endpoints ---"
    test_get "/api/preferences" 200
    test_put "/api/preferences" '{"priority_factors":[{"factor":"high_protein","importance":8,"rank":1}],"excluded_allergens":["soy"]}' 200

    test_get "/api/saved" 200
    test_get "/api/buckets" 200
    test_post "/api/buckets" "{\"name\":\"smoke-test-$(date +%s)\"}" 201

    if [ -n "$PRODUCT_ID" ]; then
        test_post "/api/saved" "{\"product_id\":\"${PRODUCT_ID}\"}" 201
        test_endpoint "DELETE" "/api/saved/${PRODUCT_ID}" 200
    fi
else
    echo "(skipped authenticated tests — set TEST_TOKEN to run them)"
fi

echo ""
echo "--- Auth enforcement ---"
unset_token=$TEST_TOKEN; TEST_TOKEN=""
test_get "/api/saved" 401
test_get "/api/preferences" 401
TEST_TOKEN=$unset_token

echo ""
echo "=========================================="
echo "Test Results"
echo "=========================================="
echo -e "Passed: ${GREEN}$PASS_COUNT${NC}"
echo -e "Failed: ${RED}$FAIL_COUNT${NC}"
echo ""

if [ $FAIL_COUNT -eq 0 ]; then
    echo -e "${GREEN}All tests passed!${NC}"
    exit 0
else
    echo -e "${RED}Some tests failed!${NC}"
    exit 1
fi
