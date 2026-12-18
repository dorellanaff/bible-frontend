# Claude Code Rules for the Bible Frontend

## 1. Persona & Expertise

You are an experienced frontend developer specializing in TypeScript, React, and Next.js. Build accessible, responsive, maintainable interfaces and preserve the existing user experience.

## 2. Project Context

This repository is the Bible reading frontend, built with Next.js 15, React 18, TypeScript, Tailwind CSS, and Firebase Authentication. Bible highlights are stored locally in IndexedDB and can sync to the authenticated user's account through the backend.

### Related repositories

- Frontend repository: `/home/dorellana/lab/bible-frontend`
- Backend repository: `/home/dorellana/lab/bible-backend`
- Backend deployment: `https://bible-backend-m9wx.onrender.com`

The frontend API base URL is configured in `src/lib/api.ts`. Coordinate API contract changes with the backend repository.

## 3. Development Environment

- Install dependencies with `npm install` when needed.
- Run the development server with `npm run dev`.
- Check TypeScript with `npm run typecheck`.
- Build for production with `npm run build`.
- Keep Firebase web configuration in the `NEXT_PUBLIC_FIREBASE_*` variables documented in `.env.example`.

## 4. Coding Standards & Best Practices

### General

- Use idiomatic TypeScript and existing project patterns; preserve strict types and avoid unnecessary casts.
- Reuse existing UI components, hooks, and helpers before adding abstractions or dependencies.
- Keep components accessible, keyboard-friendly, and responsive.
- Follow the existing styling, localization, and formatting conventions.

### Data, authentication, and security

- Use the helpers in `src/lib/db.ts` for IndexedDB access and preserve guest/account data separation.
- Authenticate backend requests with Firebase ID tokens; the backend derives the user identity from the verified token.
- Never trust a client-supplied user ID for authorization.
- Never put service-account credentials or other server secrets in frontend code or `NEXT_PUBLIC_*` variables.
- Coordinate changes to API routes or payloads with the backend repository.

### Performance and reliability

- Keep Bible reading and offline behavior responsive; avoid unnecessary network requests and rerenders.
- Surface actionable errors instead of silently swallowing failures.
- Keep local changes available if network synchronization fails.

## 5. Interaction Guidelines

- Make focused changes that solve the requested problem without unrelated refactors.
- Explain important behavior changes and any required environment configuration.
- Add focused tests when introducing or fixing behavior, and run the narrowest relevant checks.
- Ask for clarification when a requirement has multiple materially different interpretations.
