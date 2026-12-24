# EduPlatform frontend (working name)

The two websites of EduPlatform, a platform for schools and colleges. The backend (API, database, design documents) lives in the separate **eduplatform-backend** repository. The frontend talks to it only via HTTP: `http://localhost:3000/api/v1`, documented in Swagger at http://localhost:3000/api/docs and step by step, with requests to try, in the API playground at http://localhost:3000/api/playground.

| App | URL | Who logs in | What they do |
|---|---|---|---|
| **Super admin console** (`apps/admin`) | http://localhost:3003 | EduPlatform staff | Dashboard; create organizations with their **type** (School, Intermediate, Degree, Engineering), code, **branches** and first admin; add / close / reopen / delete branches; switch modules on/off; suspend / activate; **predefined roles** (what Director, Principal, Branch admin… may do, for every organization; create new ones; reset to EduPlatform defaults); change password |
| **Web app** (`apps/web`) | http://localhost:3001 | An organization's staff | Dashboard (your roles and places, numbers for your part, quick actions); organization; branches; users with **roles at the organization or a branch**; own roles (View / Create / Edit / Delete grid); audit log (who, where, what); change password. **Academic** (when the module is on): academic years; the **structure** for the organization's type (school classes / groups and streams / courses and specializations, progression, level names); **sections** per branch; subjects (per class, inherited below); calendar (weekly off days, holidays). **Students** (when the module is on): Current / Outgoing tabs with filters by branch, year, structure and section, **Add student** / **Import students** buttons and view / edit icons per row; add and edit a student with every detail, checked in the browser and again by the API (sensitive details only for those allowed); the student's page with a placement timeline, change section, change branch, mark as left / re-admit, guardians, documents; **Top rankers** by learner level; promote a branch to the next year, a whole section or the ticked students (add a missing next-year section from the same page; undo); import from CSV into one chosen section (valid rows in, invalid rows listed with reasons) with **import history**; admission numbers (automatic pattern or typed, also switchable on the import page) and document types (Student settings). **Evaluation** (when the module is on): exam types; exams for a year, group, stream or section at one branch or every branch, with subjects and their maximum / pass marks; marks by hand per section and by CSV upload (template with the students, check first, upload records); results with ranks; lock / unlock; **edit an open exam** (type, name, dates, subjects). Part 2: syllabus chapters per subject (Academic → a subject → Chapters), ticked per exam subject; **grading schemes** (grades, GPA, a default scheme); **report cards** (settings with a logo, one PDF per student or in bulk); **overviews** of an exam (branches, groups, sections, subjects, toppers) and of a year's exams; results and report cards of locked exams in the **portal**. For +2 colleges: **public exams** (Jr / Sr IPE, betterment, JEE, EAMCET, NEET; papers, results uploaded from a CSV), **progress reports** (every exam per type with ranks and CPI, class average, five best totals, public exams, attendance; screen and PDF, one student or a section), results as a CSV, and an **exam report** of the top rankers as a CSV. Report cards, part 2: **internal exams** added to an exam, **consolidated report cards** of several exams with weights, teachers' **remarks**, a brand color (also picked from the logo), watermark, signature and stamp per branch with a **live preview**, every PDF previewed before download (with dates for consolidated and progress reports), charts on the progress report; reports not used by the organization's type are hidden. **Attendance** (when the module is on): dashboards per role; a section's register per day or period (mark, change, correct with a reason, bulk marking, history); staff check-in and staff register; leave with approval; CSV import with a check step; biometric devices and a device logs preview; low-attendance alerts; reports as CSV, Excel and PDF; settings per organization and branch |

**Parents and students** log in on the same page and land in the **portal** (`app/portal`): their children's (or their own) details, attendance, documents, leave requests, and the results and report cards of locked exams; nothing of the staff side. Staff give them logins on a student's page.

Everyone in an organization uses the same web app, but sees only what their roles allow, **where** they apply: a Branch admin or Principal sees and manages only their branch; a Director sees every branch, with filters; an Organization admin can do everything.

## Getting started (Windows)

Prerequisites: Node.js 22 or newer, and the backend running (see its README).

```sh
npm install  # ONE install for both apps (one node_modules at the top)
copy .env.example apps\web\.env.local
copy .env.example apps\admin\.env.local
npm run dev  # starts both apps
```

Try it:

1. Open http://localhost:3003 and log in as the super admin (the `SEED_SUPER_ADMIN_...` values in the backend's `.env`).
2. **Organizations → New organization**: fill in the organization, its type and code, its branches and its first admin.
3. Open http://localhost:3001 and log in with that admin's email and password.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Both apps in watch mode |
| `npm run dev:web` / `npm run dev:admin` | One app |
| `npm run build` | Production build of both apps |
| `npm run lint` | Code rules |
| `npm run typecheck` | TypeScript errors |
| `npm run format` | Formats all code |

Before you push: `npm run lint && npm run typecheck && npm run build`. CI runs the same.

## How a page works (read this first)

Every page follows the same pattern. Take **Branches** (`apps/web/app/(app)/branches/`):

| File | Runs on | What it does |
|---|---|---|
| `page.tsx` | server | Loads data with `api('/branches')` and renders the table |
| `actions.ts` | server | `renameBranch(...)`: what happens when the form is sent. Calls the API, returns `{ error }` or `{ success }` |
| `[id]/page.tsx` | server | One branch, with the rename form: `/branches/<id>` |

The flow when a user renames a branch:

```
browser form ──> actions.ts renameBranch() ──> PATCH /api/v1/branches/<id> (with the user's token)
                        │                                     │
                        │ <── { error: "name is required" } ─┘ (shown above the form)
                        └── revalidatePath('/branches') ──> page.tsx loads the list again
```

The shared pieces:

| File | What it does |
|---|---|
| `lib/api.ts` | `api(path, { method, body })`: calls the backend with the login token. Session ended → login page; no permission → "No access" page |
| `lib/session.ts` | The login token, kept in an **httpOnly cookie** (browser JavaScript can't read it) |
| `middleware.ts` | Runs before every page: no login cookie → `/login` |
| `app/login/` | Login page + `actions.ts` that calls `/auth/login` and stores the token |
| `app/logout/route.ts` | Clears the cookie, goes to `/login` |
| `app/(app)/layout.tsx` (web) / `app/(console)/layout.tsx` (admin) | The sidebar menu and header around every page after login |
| `lib/me.ts` (web) | `getMe()` = who is logged in; `can(me, 'access.user.view')` = may they do this somewhere? (menus); `canAt(me, 'platform.branch.update', { branchId })` = may they do it **here**? (buttons) |
| `packages/ui` | Buttons, cards, tables, form fields, `ActionForm` (every form) and the page frame |

**Hiding a button is not security.** The backend checks every permission again; the frontend only hides what the user can't use.

## Adding a page

1. Find the endpoint in Swagger (http://localhost:3000/api/docs) and add the response type to `lib/types.ts`.
2. Create `app/(app)/<name>/page.tsx` that calls `api<YourType>('/<endpoint>')`.
3. For forms: add a server action to `app/(app)/<name>/actions.ts` and use `<ActionForm action={...}>`.
4. Add the menu item in `app/(app)/layout.tsx` with the permission it needs.
5. `npm run lint && npm run typecheck && npm run build`.

## Folders

| Folder / file | What it is |
|---|---|
| `apps/web/` | Web app for an organization's staff |
| `apps/admin/` | Super admin console |
| `packages/ui/` | Shared components and styles (Tailwind) |
| `.github/workflows/` | CI |
| `package.json` | Commands, and the list of apps/packages (`workspaces`) |
| `eslint.config.mjs`, `.prettierrc.json`, `.editorconfig` | Code rules and formatting |
| `.env.example` | Template for each app's `.env.local` |
| `CLAUDE.md` | The working agreement: rules for this repository |

Generated folders, never edited or committed: `node_modules/`, `.next/`.
