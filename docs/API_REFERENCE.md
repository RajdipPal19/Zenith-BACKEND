# API Reference — SaaS-MERN

**Base URL:** `http://localhost:3000/api/v1`
**Auth:** JWT access token via `Authorization: Bearer <token>` **or** `accessToken` HTTP-only cookie. Refresh token is an HTTP-only cookie scoped to `/api/v1/auth`.

## Totals

| Group | Endpoints |
|---|---|
| Auth | 11 |
| Project | 9 |
| Ticket | 10 |
| **Total (under `/api/v1`)** | **30** |
| Health check (`GET /`, outside `/api/v1`) | 1 |

## Middleware legend

| Name | Purpose |
|---|---|
| `authMiddleware` | Verifies JWT (header or cookie), loads `req.user`. 401 if missing/invalid. |
| `requireRole([...])` | Org-role gate on `req.user.role`. 403 if not allowed. |
| `requireProjectRole([...])` | Loads project + membership; checks membership and (if roles given) project role. Attaches `req.project`, `req.projectMember`. 403/404 otherwise. Empty `()` = any member. |
| `validate(schema)` | Zod validation of `body`/`query`/`params`. 400 with field errors on failure. |

---

## Auth — `/api/v1/auth` (10)

### 1. `GET /auth/google`
Initiate Google OAuth login/registration.
- **Query params:** `token` *(optional)* — invite token, forwarded as OAuth `state` (required for new-user registration).
- **Middleware:** none (delegates to Passport Google strategy).

### 2. `GET /auth/google/callback`
Google OAuth callback. Issues access + refresh token cookies and returns the user.
- **Query params:** `code`, `state` (supplied by Google; `state` carries the invite token).
- **Middleware:** `passport.authenticate("google")`.

### 3. `GET /auth/invite/:token`
Get the status of an invitation (used by the accept-invite page).
- **Path params:** `token` *(required)*.
- **Middleware:** none (public).

### 4. `POST /auth/invite/send-otp`
Generate and email a 6-digit OTP for an invitation.
- **Body:** `token` *(required, string)*.
- **Middleware:** `validate(sendOtpSchema)`.

### 5. `POST /auth/invite/verify-otp`
Verify the OTP for an invitation (marks invite `OTP_VERIFIED`).
- **Body:** `token` *(required)*, `email` *(required, email)*, `otp` *(required, 6 chars)*.
- **Middleware:** `validate(verifyOtpSchema)`.

### 6. `POST /auth/refresh`
Rotate tokens using the refresh-token cookie; sets new access + refresh cookies.
- **Params:** none in body — reads `refreshToken` from cookies.
- **Middleware:** none (cookie-based).

### 7. `POST /auth/logout`
Invalidate the refresh token server-side and clear auth cookies.
- **Params:** none — reads `refreshToken` from cookies.
- **Middleware:** none.

### 8. `GET /auth/whoami`
Return the current authenticated user (with populated projects).
- **Params:** none.
- **Middleware:** `authMiddleware`.

### 9. `GET /auth/users`
List users (id, name, email, **roles[]**, joined date, status), optionally filtered by org role and status.
- **Query params:**
  - `role` *(optional, enum `MANAGER`\|`LEAD`\|`MEMBER`)* — when provided, returns users whose `roles` array contains that role; omitted returns all.
  - `status` *(optional, enum `REGISTERED`\|`PENDING`)* — when set to `REGISTERED`, returns only registered users. When set to `PENDING`, returns only pending invitations (that have not registered yet). Omitted returns both.
- **Response behavior for pending invitations:**
  - Returned items have name as `"Pending Invitation"`, status as their invite status (e.g. `PENDING`, `OTP_VERIFIED`), and joinedDate as `"Invited (<status>)"`.
- **Middleware:** `authMiddleware` → `validate(getUsersSchema)`.

### 10. `POST /auth/invite`
Create and email an invitation (Manager only).
- **Body:** `email` *(required, email)*, `role` *(optional enum `MANAGER`\|`LEAD`\|`MEMBER`, default `MEMBER`)*.
- **Middleware:** `authMiddleware` → `requireRole(MANAGER)` → `validate(inviteSchema)`.

### 11. `PATCH /auth/users/:userId/roles`
Replace a user's organization roles (Manager only). A user may hold multiple org roles; permissions are the **union** across them. Sends the affected user a notification email. Callers cannot change their own roles; a no-op (same set) returns success without emailing.
- **Targeting pending invites**: If the `userId` corresponds to a pending `Invite` document ID (status `PENDING` or `OTP_VERIFIED`), it will update the roles directly on the invitation record instead of a user document.
- **Path params:** `userId` *(required)* — User ID or Invite ID.
- **Body:** `roles` *(required, non-empty array of enum `MANAGER`\|`LEAD`\|`MEMBER`; duplicates are de-duplicated)*.
- **Middleware:** `authMiddleware` → `requireRole(MANAGER)` → `validate(changeUserRolesSchema)`.

---

## Project — `/api/v1/projects` (9)

### 11. `POST /projects`
Create a project (auto-generates a unique `key` if omitted); creator becomes `PROJECT_OWNER`.
- **Body:** `name` *(required)*, `key`, `description`, `organizationId`, `visibility` (`PRIVATE`\|`PUBLIC`), `settings{ allowGuestAccess, taskPrefix, defaultBoard }`, `startDate`, `dueDate`, `members[]` *(all optional)*.
- **Middleware:** `authMiddleware` → `requireRole([MANAGER, LEAD])` → `validate(createProjectSchema)`.

### 12. `GET /projects`
List all projects the current user is a member of (includes `myRole`).
- **Params:** none.
- **Middleware:** `authMiddleware`.

### 13. `GET /projects/:projectId`
Get project details plus the caller's role.
- **Path params:** `projectId` *(required)*.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 14. `PATCH /projects/:projectId`
Update project fields.
- **Path params:** `projectId`.
- **Body:** `name`, `description`, `visibility`, `settings{ allowGuestAccess, defaultBoard }`, `startDate`, `dueDate` *(all optional)*.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER, PROJECT_MAINTAINER])` → `validate(updateProjectSchema)`.

### 15. `PATCH /projects/:projectId/archive`
Archive a project (sets `status = ARCHIVED`).
- **Path params:** `projectId`.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER])`.

### 16. `POST /projects/:projectId/members`
Add a member by email.
- **Path params:** `projectId`.
- **Body:** `email` *(required, email)*, `role` *(required enum `PROJECT_OWNER`\|`PROJECT_MAINTAINER`\|`PROJECT_EXECUTOR`)*.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER, PROJECT_MAINTAINER])` → `validate(addMemberSchema)`.

### 17. `GET /projects/:projectId/members`
List project members (with user name/email/role).
- **Path params:** `projectId`.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 18. `PATCH /projects/:projectId/members/:userId`
Change a member's project role.
- **Path params:** `projectId`, `userId`.
- **Body:** `role` *(required enum project role)*.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER])` → `validate(updateMemberRoleSchema)`.

### 19. `DELETE /projects/:projectId/members/:userId`
Remove a member (cannot remove the owner) using a soft-delete mechanism.
- **Soft deletion**: Updates `isDeleted` to `true` on the `ProjectMember` record rather than removing it from the database.
- **Safety check**: Returns a `400` error if the member has active (non-closed) tickets assigned to them in the project. Close or reassign the tasks first.
- **Path params:** `projectId`, `userId`.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER])`.

---

## Ticket — `/api/v1/projects/...` (10)
Mounted on the projects path with `mergeParams`, so `:projectId` is available.

### 20. `GET /projects/:projectId/members/assignable`
List members eligible to be assigned tickets (for the assignee dropdown).
- **Inclusions**: Returns active project members, soft-deleted project members, and any historical users who still have tickets assigned to them in the project.
- **Inactive indicators**: Soft-deleted and historical members will have `isInactive: true` and their name suffixed with ` (Removed)`.
- **Path params:** `projectId`.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 21. `GET /projects/:projectId/activity`
Recent ticket activity feed across the whole project (latest 40).
- **Path params:** `projectId`.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 22. `POST /projects/:projectId/tickets`
Create a ticket (generates `ABC-N` issue id, appended to end of order).
- **Path params:** `projectId`.
- **Body:** `title` *(required)*, `description`, `assigneeId` *(nullable)*, `priority` *(enum)*, `estimateHours` *(number ≥ 0)*, `dueDate` *(all but title optional)*.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER, PROJECT_MAINTAINER])` → `validate(createTicketSchema)`.

### 23. `GET /projects/:projectId/tickets`
List tickets with optional filters.
- **Path params:** `projectId`.
- **Query params:** `search`, `status` *(enum)*, `priority` *(enum)*, `assigneeId` *(id or `unassigned`)* — all optional.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 24. `PATCH /projects/:projectId/tickets/reorder`
Persist manual drag-and-drop ordering.
- **Path params:** `projectId`.
- **Body:** `orderedIds` *(required, array of ticket ids, min 1)*.
- **Middleware:** `authMiddleware` → `requireProjectRole([PROJECT_OWNER, PROJECT_MAINTAINER])` → `validate(reorderTicketsSchema)`.

### 25. `GET /projects/:projectId/tickets/:ticketId`
Get a ticket with its activity timeline and the caller's role.
- **Path params:** `projectId`, `ticketId`.
- **Middleware:** `authMiddleware` → `requireProjectRole()` *(any member)*.

### 26. `PATCH /projects/:projectId/tickets/:ticketId`
Update ticket fields (executors limited to their own assigned ticket; reassign is maintainer+).
- **Path params:** `projectId`, `ticketId`.
- **Body:** `title`, `description`, `assigneeId` *(nullable)*, `priority` *(enum)*, `estimateHours` *(≥ 0)*, `dueDate` *(all optional)*.
- **Middleware:** `authMiddleware` → `requireProjectRole()` → `validate(updateTicketSchema)`. *(Fine-grained executor/assignee enforcement is in the service layer.)*

### 27. `PATCH /projects/:projectId/tickets/:ticketId/status`
Change ticket status (keeps `isClosed`/`closedAt` consistent).
- **Path params:** `projectId`, `ticketId`.
- **Body:** `status` *(required, enum `OPEN`\|`IN_PROGRESS`\|`IN_REVIEW`\|`DONE`\|`CLOSED`)*.
- **Middleware:** `authMiddleware` → `requireProjectRole()` → `validate(updateStatusSchema)`.

### 28. `PATCH /projects/:projectId/tickets/:ticketId/close`
Close a ticket (shortcut for status → `CLOSED`).
- **Path params:** `projectId`, `ticketId`.
- **Middleware:** `authMiddleware` → `requireProjectRole()`.

### 29. `PATCH /projects/:projectId/tickets/:ticketId/time`
Log time spent on a ticket.
- **Path params:** `projectId`, `ticketId`.
- **Body:** `timeSpentHours` *(required, number ≥ 0)*.
- **Middleware:** `authMiddleware` → `requireProjectRole()` → `validate(updateTimeSchema)`.

---

## Health check (outside `/api/v1`)

### `GET /`
Service liveness probe — returns a welcome JSON.
- **Params:** none.
- **Middleware:** none.

---

## Notes
- **Validation params:** `validate(...)` schemas validate the `body` object shown for each endpoint; `query`/`params` are also passed through the schema where applicable.
- **Service-layer authorization:** ticket update/status/close/time routes use `requireProjectRole()` (any member) at the route, but the service enforces that a `PROJECT_EXECUTOR` may only modify tickets assigned to them, and that reassignment requires `PROJECT_OWNER`/`PROJECT_MAINTAINER`.
- **Route mounting note:** both the project and ticket routers are mounted at `/projects`; ticket routes use distinct sub-paths (`/tickets`, `/activity`, `/members/assignable`) so they don't collide with project routes.
