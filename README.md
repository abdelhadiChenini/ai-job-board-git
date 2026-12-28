# Ameel AI (`ameelai.com`)

Full-stack web platform connecting AI laboratories and companies with remote AI trainers, evaluators, and domain specialists across the EMEA region.

**Live site:** https://ameelai.com

## Overview

Ameel AI combines a public opportunities board, AI platform directory, and expert profiles with a candidate dashboard and protected admin panel:

- **Opportunities & Directory:** Curated remote AI roles, platform listings, blog posts, SEO metadata, and public expert profiles.
- **Candidate Dashboard:** Multi-module training LMS (embedded YouTube lessons, MCQ quizzes, and progress tracking), skill assessments with audio submissions and appeals, and an AI CV builder.
- **Admin Panel:** Management views for users, opportunities, platforms, regions, categories, blogs, pages, reviews, messages, newsletters, SEO/sitemaps, SMTP settings, and subscriptions.
- **Integrations & Agent-Readiness:** NextAuth authentication, PayPal subscription billing and webhooks, Resend/SMTP email workflows, OpenAI-powered CV/grading flows, plus MCP/agent-readiness endpoints (`llms.txt`, markdown negotiation, and `/api/mcp`).

## Tech Stack

- **Framework:** Next.js 16.4.0 (`next build --webpack`) with App Router and TypeScript (99.5% of the repo)
- **Styling:** Tailwind CSS and PostCSS
- **Database & ORM:** MySQL with Prisma ORM v5.22.0
- **Authentication:** NextAuth
- **Testing & Linting:** Vitest (`vitest.config.ts`) and ESLint (`eslint.config.mjs`)
- **Deployment:** Standalone Next.js build on Hostinger (Node.js 22)

## Repository Structure

```text
app/               Next.js App Router pages, dashboards, admin views, and API routes
components/        Shared React UI components
lib/               Core utilities, integrations, and font/grading helpers
prisma/            Prisma schema, migrations/config, and database seed scripts
public/            Static assets and agent-readiness metadata
scripts/           Standalone operational and course-level seeding scripts
tests/             Automated Vitest test suite (18 test files / 204 tests)
types/             Shared TypeScript and NextAuth type declarations
proxy.ts           Next.js 16 request proxy (middleware)
