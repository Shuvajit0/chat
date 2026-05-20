# Developer Guide - AI SaaS Platform

Quick reference for developers working with this AI SaaS platform.

## Architecture Overview

```
Frontend (React/Next.js)
    ↓
Express API Server
    ↓
PostgreSQL Database
    ↓
AI Provider APIs (OpenAI, Anthropic, Google, Cohere)
```

## Core Concepts

### Credits System
- 1 credit = $0.001
- Deducted based on actual token usage
- Calculated as: `(inputTokens × inputCost + outputTokens × outputCost) × 1000`

### Subscription Plans
- **Free**: $0/month, 5K credits, limited models
- **Pro**: $29/month, 1M credits, all models
- **Enterprise**: $299/month, 10M credits, custom limits

### Rate Limiting
- 60 requests per minute per user
- Returns 429 Too Many Requests
- Includes retry-after header

## Adding a New AI Provider

### 1. Create Route Handler

```typescript
// artifacts/api-server/src/routes/newprovider.ts
import { Router } from "express";
import { deductCredits, checkUserCredits, calculateCost } from "../lib/billing";

const router = Router();

router.post("/newprovider/endpoint", async (req, res) => {
  const userId = req.userId;
  const apiKey = req.headers["x-api-key"];

  // 1. Check credits
  const hasCredits = await checkUserCredits(userId, estimatedCost);
  if (!hasCredits) {
    res.status(402).json({ error: "Insufficient credits" });
    return;
  }

  // 2. Call provider API
  const response = await fetch("provider-api-url", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(req.body),
  });

  // 3. Calculate and deduct costs
  if (response.status === 200) {
    const data = await response.json();
    const cost = await calculateCost(modelId, {
      inputTokens: data.usage.input,
      outputTokens: data.usage.output,
    });

    await deductCredits(
      userId,
      cost.creditsUsed,
      modelId,
      null,
      data.usage.input,
      data.usage.output,
      "success"
    );
  }

  res.json(response);
});

export default router;
```

### 2. Add Model Pricing

Update the seed script with new models:

```typescript
// lib/db/scripts/seed-pricing.ts
{
  id: "model-id",
  name: "Model Name",
  provider: "newprovider",
  modelId: "api-model-id",
  inputCostPer1kTokens: "0.001",
  outputCostPer1kTokens: "0.002",
  costPer1kTokens: "0.0015",
  isActive: true,
}
```

### 3. Register Route

```typescript
// artifacts/api-server/src/routes/index.ts
import newproviderRouter from "./newprovider";
router.use(newproviderRouter);
```

## Adding a New Subscription Tier

### 1. Create Plan in Database

```typescript
// lib/db/scripts/seed-pricing.ts
{
  id: "plan_starter",
  name: "Starter",
  monthlyPrice: "9.00",
  monthlyCredits: 50000,
  maxRequestsPerDay: 1000,
  allowedModels: ["gpt-4-mini", "claude-3-haiku"],
  features: ["50K credits", "Basic models", "Email support"],
  isActive: true,
}
```

### 2. Update Pricing Page

```typescript
// artifacts/chathub/src/app/pricing/page.tsx
// Page automatically fetches and displays all active plans
// No code changes needed - just update database
```

## Working with Credits

### Check User Credits
```typescript
import { checkUserCredits } from "@/lib/billing";

const hasSufficientCredits = await checkUserCredits(userId, 1000);
if (!hasSufficientCredits) {
  return res.status(402).json({ error: "Insufficient credits" });
}
```

### Calculate Cost
```typescript
import { calculateCost } from "@/lib/billing";

const cost = await calculateCost("gpt-4-turbo", {
  inputTokens: 500,
  outputTokens: 200,
});
// cost = { cost: 0.008, creditsUsed: 8 }
```

### Deduct Credits
```typescript
import { deductCredits } from "@/lib/billing";

await deductCredits(
  userId,          // User ID
  creditsUsed,     // Number of credits to deduct
  modelId,         // Model used
  sessionId,       // Chat session (optional)
  inputTokens,     // Input token count
  outputTokens,    // Output token count
  "success",       // "success" or "failed"
  errorMsg         // Error message (optional)
);
```

## Frontend Integration

### Get User Subscription
```typescript
const response = await fetch("/api/billing/subscription");
const data = await response.json();
// Returns: { subscription, plan }
```

### Get Usage Stats
```typescript
const response = await fetch("/api/billing/usage");
const data = await response.json();
// Returns: { totalLogs, totalTokens, totalCost, byModel, recentUsage }
```

### Update Model Selector
```typescript
import { ModelSelectWithCosts } from "@/components/model-select-with-costs";

<ModelSelectWithCosts
  selectedModel={selectedModel}
  setSelectedModel={setSelectedModel}
  userCredits={userCredits}
  userPlanAllowedModels={plan.allowedModels}
/>
```

## Error Handling

### Validation Errors
```typescript
import { validateRequestBody, sendValidationError } from "@/lib/validation";

const errors = validateRequestBody(req.body, ["field1", "field2"]);
if (errors.length > 0) {
  sendValidationError(res, errors);
  return;
}
```

### Async Handlers
```typescript
import { asyncHandler } from "@/lib/validation";

router.post("/endpoint", asyncHandler(async (req, res) => {
  // Any thrown errors are caught and handled
}));
```

### Error Boundary (Frontend)
```typescript
import { ErrorBoundary } from "@/components/error-boundary";

<ErrorBoundary>
  <YourComponent />
</ErrorBoundary>
```

## Environment Variables

### Required
- `DATABASE_URL` - PostgreSQL connection string
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service key
- `PORT` - Server port (default: 3001)

### Optional
- `ANTHROPIC_API_KEY` - Claude API key
- `OPENAI_API_KEY` - OpenAI API key
- `GOOGLE_API_KEY` - Google Gemini API key
- `COHERE_API_KEY` - Cohere API key
- `NODE_ENV` - Environment (development/production)

## Database Queries

### Get User's Current Subscription
```typescript
import { getUserSubscription } from "@/lib/billing";

const subscription = await getUserSubscription(userId);
```

### Get Plan Details
```typescript
import { getPlanDetails } from "@/lib/billing";

const plan = await getPlanDetails(planId);
```

### Query Usage Logs
```typescript
// Via Supabase
const { data } = await supabase
  .from("api_usage_log")
  .select("*")
  .eq("user_id", userId)
  .gte("created_at", startDate);
```

## Testing

### Test Credit Deduction
```bash
curl -X POST http://localhost:3001/api/openai/v1/chat/completions \
  -H "x-api-key: sk-..." \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4-turbo","messages":[...]}'
```

### Check User Credits
```bash
curl http://localhost:3001/api/billing/subscription
```

### Get Models List
```bash
curl http://localhost:3001/api/billing/models
```

## Performance Tips

1. **Cache Model List**: Models are cached for 1 hour
2. **Batch Credit Updates**: Consider batching multiple operations
3. **Connection Pooling**: Database uses 10-connection pool
4. **Rate Limiting**: Built-in to prevent abuse

## Debugging

### Enable Debug Logging
```typescript
console.log("[v0] Debug message:", variable);
```

### Check Server Logs
```bash
# Production logs include:
# - Error stacktraces
# - Request IDs for tracing
# - Timestamp and source
```

### Database Issues
```bash
# Check connection
psql $DATABASE_URL -c "SELECT version();"

# Check tables exist
psql $DATABASE_URL -c "\dt"

# View recent usage logs
psql $DATABASE_URL -c "SELECT * FROM api_usage_log ORDER BY created_at DESC LIMIT 10;"
```

## Common Issues

### "Insufficient credits" at 402
- Check user's current_credits in database
- Verify credit calculation is correct
- Check if monthly reset was performed

### Rate limit 429
- User made >60 requests/minute
- Wait for minute window to reset
- Check X-RateLimit-Reset header

### Model not found
- Verify model exists in ai_models table
- Check model is_active = true
- Verify plan allows the model

### Database connection errors
- Check DATABASE_URL format
- Verify database is running
- Check firewall/security groups
- Review connection pool settings

## Useful Commands

```bash
# Seed database
npx ts-node lib/db/scripts/seed-pricing.ts

# Run migrations (when using Drizzle migrations)
npm run db:migrate

# Type check
npm run typecheck

# Build
npm run build

# Development
npm run dev
```

## Resources

- [Drizzle ORM Docs](https://orm.drizzle.team)
- [Express.js Docs](https://expressjs.com)
- [Next.js Docs](https://nextjs.org/docs)
- [Supabase Docs](https://supabase.com/docs)
- [PostgreSQL Docs](https://www.postgresql.org/docs)

## Support

For questions:
1. Check PRODUCTION_SETUP.md for setup issues
2. Review IMPLEMENTATION_SUMMARY.md for architecture
3. Check error logs for error details
4. Review database schema for data structure
