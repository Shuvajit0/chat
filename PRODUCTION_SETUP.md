# AI SaaS Platform - Production Setup Guide

This is a complete, production-ready AI SaaS platform that supports multiple AI models with integrated billing and credit system.

## Features

- **Multi-Model Support**: Anthropic (Claude), OpenAI (GPT), Google (Gemini), Cohere
- **Flexible Pricing Plans**: Free, Pro, and Enterprise tiers
- **Credit-Based Billing**: Track API usage and deduct credits
- **Usage Analytics**: Detailed analytics and usage history
- **Rate Limiting**: Built-in rate limiting to prevent abuse
- **Error Handling**: Comprehensive error handling and validation
- **Secure Authentication**: User authentication and authorization
- **Production Ready**: Graceful shutdown, error tracking, logging

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL database (Supabase recommended)
- API keys for desired AI providers (optional but recommended)

### 1. Environment Setup

Create `.env.local` in both `artifacts/chathub` and `artifacts/api-server`:

```env
# Database
DATABASE_URL=postgresql://user:password@host:port/database
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-key

# Server
PORT=3001
NODE_ENV=production

# Optional: AI Provider Keys
ANTHROPIC_API_KEY=sk-...
OPENAI_API_KEY=sk-...
GOOGLE_API_KEY=your-key
COHERE_API_KEY=your-key
```

### 2. Database Setup

Create tables using Drizzle ORM:

```bash
cd lib/db
npm run migrate
```

### 3. Seed Database with Plans and Models

```bash
npx ts-node scripts/seed-pricing.ts
```

This creates:
- 3 subscription plans (Free, Pro, Enterprise)
- 9 AI models with pricing information

### 4. Install Dependencies

```bash
# Install root dependencies
npm install

# Install workspace dependencies
npm run install:all
```

### 5. Start Development

```bash
# Start both backend and frontend
npm run dev
```

Or separately:

```bash
# Terminal 1: Backend API Server
cd artifacts/api-server
npm run dev

# Terminal 2: Frontend
cd artifacts/chathub
npm run dev
```

## Project Structure

```
├── lib/db/                    # Database schema and migrations
│   ├── src/schema/
│   │   ├── auth.ts           # User authentication tables
│   │   ├── chat.ts           # Chat history tables
│   │   └── pricing.ts        # NEW: Pricing, plans, and usage tables
│   └── scripts/
│       └── seed-pricing.ts   # NEW: Database seeding script
│
├── artifacts/
│   ├── api-server/           # Express API backend
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   │   ├── anthropic.ts    # Claude API proxy
│   │   │   │   ├── openai.ts       # NEW: OpenAI proxy with credits
│   │   │   │   ├── gemini.ts       # NEW: Gemini proxy with credits
│   │   │   │   ├── cohere.ts       # NEW: Cohere proxy with credits
│   │   │   │   └── billing.ts      # NEW: Billing & subscription endpoints
│   │   │   ├── lib/
│   │   │   │   ├── billing.ts      # NEW: Credit management utilities
│   │   │   │   ├── validation.ts   # NEW: Request validation
│   │   │   │   └── env-validator.ts # NEW: Environment validation
│   │   │   ├── middlewares/
│   │   │   │   └── rateLimitMiddleware.ts # NEW: Rate limiting
│   │   │   ├── app.ts
│   │   │   ├── index.ts
│   │   │   └── config.ts          # NEW: Application configuration
│   │   └── package.json
│   │
│   └── chathub/              # React frontend
│       ├── src/
│       │   ├── app/
│       │   │   ├── page.tsx           # Home page
│       │   │   ├── billing/
│       │   │   │   └── page.tsx      # NEW: Billing dashboard
│       │   │   └── pricing/
│       │   │       └── page.tsx      # NEW: Pricing page
│       │   └── components/
│       │       ├── model-select-with-costs.tsx  # NEW: Cost-aware model selector
│       │       └── error-boundary.tsx            # NEW: Error boundary
│       └── package.json
```

## API Endpoints

### Billing Endpoints

- `GET /api/billing/subscription` - Get current subscription
- `GET /api/billing/usage` - Get usage statistics
- `GET /api/billing/plans` - Get all subscription plans
- `GET /api/billing/models` - Get available AI models
- `POST /api/billing/upgrade` - Upgrade subscription plan

### AI Model Endpoints

- `POST /api/anthropic/v1/messages` - Claude API
- `POST /api/openai/v1/chat/completions` - GPT API
- `POST /api/gemini/v1/messages` - Gemini API
- `POST /api/cohere/v1/generate` - Cohere API

All model endpoints track credit usage and enforce limits.

## Database Schema

### Subscription Plans

```sql
CREATE TABLE subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  monthly_price NUMERIC,
  monthly_credits INTEGER,
  max_requests_per_day INTEGER,
  allowed_models JSONB,
  features JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### User Subscriptions

```sql
CREATE TABLE user_subscriptions (
  id TEXT PRIMARY KEY,
  user_id VARCHAR UNIQUE NOT NULL,
  plan_id TEXT NOT NULL,
  current_credits INTEGER DEFAULT 0,
  credits_used_this_month INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active',
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

### API Usage Log

```sql
CREATE TABLE api_usage_log (
  id TEXT PRIMARY KEY,
  user_id VARCHAR NOT NULL,
  model_id TEXT NOT NULL,
  session_id TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  total_cost NUMERIC,
  credits_used INTEGER,
  status TEXT,
  error_message TEXT,
  created_at TIMESTAMP
);
```

### AI Models

```sql
CREATE TABLE ai_models (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_id TEXT NOT NULL,
  input_cost_per_1k_tokens NUMERIC,
  output_cost_per_1k_tokens NUMERIC,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);
```

## Pricing Configuration

The system includes default pricing for:

### OpenAI
- GPT-4 Turbo: $0.01-0.03 per 1K tokens
- GPT-4: $0.03-0.06 per 1K tokens
- GPT-4 Mini: $0.00015-0.0006 per 1K tokens

### Anthropic
- Claude 3 Opus: $0.015-0.075 per 1K tokens
- Claude 3 Sonnet: $0.003-0.015 per 1K tokens
- Claude 3 Haiku: $0.00025-0.00125 per 1K tokens

### Google
- Gemini 1.5 Pro: $0.0035-0.0105 per 1K tokens
- Gemini 1.5 Flash: $0.000075-0.0003 per 1K tokens

### Cohere
- Command R v1: $0.0005-0.0015 per 1K tokens

## Subscription Plans

### Free
- $0/month
- 5,000 monthly credits
- Limited model access
- 100 requests per day

### Pro
- $29/month
- 1,000,000 monthly credits
- Full model access
- 10,000 requests per day

### Enterprise
- $299/month
- 10,000,000 monthly credits
- Full model access including latest
- 100,000 requests per day

## Deployment

### Docker

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build
EXPOSE 3001
CMD ["npm", "start"]
```

### Vercel

1. Connect your GitHub repository
2. Set environment variables in project settings
3. Deploy both `artifacts/api-server` and `artifacts/chathub`

### Production Checklist

- [ ] Environment variables configured
- [ ] Database migrated and seeded
- [ ] CORS origins configured
- [ ] Rate limiting enabled
- [ ] Error logging configured
- [ ] Database backups enabled
- [ ] SSL/TLS certificates installed
- [ ] Monitoring and alerting set up
- [ ] API keys rotated
- [ ] Documentation updated

## Security Features

- **Rate Limiting**: 60 requests per minute per user
- **Request Validation**: All inputs validated and sanitized
- **Error Handling**: Production-safe error messages
- **Environment Validation**: Critical env vars checked on startup
- **Graceful Shutdown**: Proper cleanup on termination
- **CORS Protection**: Configured origin validation
- **Payload Limits**: Max 10MB request size

## Monitoring & Logging

### Log Levels
- `error`: Critical errors
- `warn`: Warnings
- `info`: General information
- `debug`: Debug information

### Key Metrics to Monitor
- API response times
- Credit usage by model
- Failed API calls
- Rate limit violations
- Database connection health

### Error Tracking

Production errors are logged with:
- Request ID
- User ID
- Error message and stack trace
- API endpoint
- Response status code

## Troubleshooting

### Low Credits Issue
- Check user subscription in database
- Verify credit allocation matches plan
- Review usage logs for accuracy

### API Failures
- Check provider API keys are set
- Verify API endpoint URLs are correct
- Check rate limiting hasn't been triggered
- Review error logs for details

### Database Connection Issues
- Verify DATABASE_URL is correct
- Check database is running
- Verify firewall rules
- Check connection pool settings

## Performance Optimization

- Database query caching enabled
- Connection pooling configured
- Model list cached for 1 hour
- Usage logs written asynchronously

## Contributing

1. Create feature branches from `main`
2. Make changes and test locally
3. Submit pull requests with clear descriptions
4. Follow existing code style and patterns

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review error logs
3. Check database for consistency
4. Contact support at support@example.com

## License

This project is proprietary. All rights reserved.
