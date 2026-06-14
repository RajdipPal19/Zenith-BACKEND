# Database Design — SaaS-MERN

**Database:** MongoDB (Atlas), accessed via Mongoose.
**Collections (Models):** 7 — `User`, `Invite`, `Project`, `ProjectMember`, `Ticket`, `TicketActivity`, `Counter`.

All models use Mongoose `timestamps: true` (adding `createdAt` / `updatedAt`) unless otherwise noted.

---

## Entity Relationship Overview

```
                         ┌─────────────┐
                         │    User     │
                         │ (accounts)  │
                         └──────┬──────┘
                                │
        invitedBy ┌─────────────┼───────────────────────────┐
                  │             │ ownerId / createdBy        │ userId
            ┌─────┴─────┐  ┌────┴───────┐            ┌───────┴────────┐
            │  Invite   │  │  Project   │◄───────────┤ ProjectMember  │
            │ (sign-up) │  │            │  projectId │ (membership +  │
            └───────────┘  └────┬───────┘            │  project role) │
                                │                     └────────────────┘
                                │ projectId
                    ┌───────────┼───────────────┐
                    │           │               │ scope (projectId)
              ┌─────┴─────┐ ┌───┴──────────┐ ┌──┴────────┐
              │  Ticket   │ │TicketActivity│ │  Counter  │
              │ (issues)  │◄┤ (timeline)   │ │ (issue #) │
              └─────┬─────┘ └──────────────┘ └───────────┘
                    │ assigneeId / reporterId → User
                    └──────────────────────────────────┘
```

**Cardinality summary**

| Relationship | Type | Via |
|---|---|---|
| User → Project | 1‑to‑many (owner) | `Project.ownerId` |
| User ↔ Project | many‑to‑many (membership) | `ProjectMember (projectId, userId)` |
| User → Invite | 1‑to‑many (inviter) | `Invite.invitedBy` |
| Project → Ticket | 1‑to‑many | `Ticket.projectId` |
| User → Ticket | 1‑to‑many (assignee, reporter) | `Ticket.assigneeId`, `Ticket.reporterId` |
| Ticket → TicketActivity | 1‑to‑many | `TicketActivity.ticketId` |
| Project → Counter | 1‑to‑1 per sequence | `Counter.scope` |

---

## 1. User
Application accounts. Created only through Google SSO after an invite is OTP‑verified.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `name` | String | required, trimmed | Display name |
| `email` | String | required, unique, lowercase, trimmed | Login identity |
| `roles` | [String (enum)] | each `MANAGER` \| `LEAD` \| `MEMBER`, default `[MEMBER]` | Organization-level roles. A user may hold several; access checks use the **union** of their roles. |
| `googleId` | String | required, unique | Google OAuth subject id |
| `refreshToken` | String | default `null` | Current rotating refresh JWT |
| `previousRefreshToken` | String | default `null` | Prior token, valid during 60s grace window (concurrent-refresh fix) |
| `refreshTokenRotatedAt` | Date | default `null` | Timestamp of last rotation |
| `projects` | [ObjectId → Project] | default `[]` | Convenience list (membership is authoritative via `ProjectMember`) |

**Hooks:** `roles` is normalized on `init` and `save` — legacy values `MAINTAINER`/`EXECUTOR` map to `MEMBER`, duplicates are removed, and an empty array falls back to `[MEMBER]`.

**Migration:** `scripts/migrate-user-roles.js` converts pre-existing single `role` strings to the `roles` array (and removes the legacy field). Idempotent.

---

## 2. Invite
Invite-only registration flow with email + OTP verification.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `email` | String | required, lowercase, trimmed | Invitee email |
| `token` | String | required, unique | Invite link token (UUID) |
| `invitedBy` | ObjectId → User | required | Inviter |
| `role` | String (enum) | `MANAGER` \| `LEAD` \| `MEMBER`, default `MEMBER` | Org role granted on accept |
| `status` | String (enum) | `PENDING` \| `OTP_VERIFIED` \| `ACCEPTED` \| `EXPIRED` \| `REVOKED`, default `PENDING` | Lifecycle state |
| `otp` | String | — | 6-digit code |
| `otpExpiresAt` | Date | — | OTP valid for 10 minutes |
| `failedAttempts` | Number | default `0` | Locks invite at 5 (→ `REVOKED`) |
| `expiresAt` | Date | required | Invite link valid for 24 hours |
| `acceptedAt` | Date | default `null` | Set when `ACCEPTED` |

**Hooks:** same legacy-role remap as `User`.

---

## 3. Project
A workspace/project that owns tickets and members.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `name` | String | required, trimmed | |
| `key` | String | required, unique, uppercase | Short prefix (e.g. `ABC`); used in issue ids |
| `description` | String | default `""` | |
| `organizationId` | ObjectId → Organization | optional | Reserved (no Organization model yet) |
| `ownerId` | ObjectId → User | required | Project owner |
| `status` | String (enum) | `ACTIVE` \| `ARCHIVED` \| `COMPLETED`, default `ACTIVE` | |
| `visibility` | String (enum) | `PRIVATE` \| `PUBLIC`, default `PRIVATE` | |
| `settings.allowGuestAccess` | Boolean | default `false` | |
| `settings.taskPrefix` | String | default `""` | Set to project `key` on creation |
| `settings.defaultBoard` | String | default `"Kanban"` | |
| `stats.totalTasks` | Number | default `0` | |
| `stats.completedTasks` | Number | default `0` | |
| `stats.totalMembers` | Number | default `0` | Incremented/decremented on member add/remove |
| `tags` | [String] | — | |
| `startDate` | Date | — | |
| `dueDate` | Date | — | |
| `createdBy` | ObjectId → User | — | |
| `updatedBy` | ObjectId → User | — | |

---

## 4. ProjectMember
Join table between `User` and `Project`, carrying the per-project role.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `projectId` | ObjectId → Project | required | |
| `userId` | ObjectId → User | required | |
| `role` | String (enum) | `PROJECT_OWNER` \| `PROJECT_MAINTAINER` \| `PROJECT_EXECUTOR`, default `PROJECT_EXECUTOR` | Project-scoped RBAC |
| `joinedAt` | Date | default `now` | |
| `isDeleted` | Boolean | default `false` | Soft-delete flag |

**Indexes:** `{ projectId: 1, userId: 1 }` **unique** — prevents duplicate memberships.

**Soft-Delete and Member Lifecycle Behavior:**
- **Soft Deletion**: Removing a project member updates `isDeleted` to `true` instead of deleting the document.
- **Active Ticket Safeguard**: A member cannot be soft-deleted if they are currently assigned to any active (non-closed) tickets in the project. Their tasks must be closed or reassigned first.
- **Active Membership Resolution**: Access control middleware (`requireProjectRole`) and active member listings (`GET /projects/:projectId/members`) query with `{ isDeleted: { $ne: true } }` to ensure only active, non-deleted members are matched.
- **Member Restoration**: If a soft-deleted member is re-added, their existing record is restored by setting `isDeleted` to `false`, updating their role to the new input role, and updating `joinedAt` to `now`. This avoids unique constraint conflicts on the `{ projectId: 1, userId: 1 }` index.

---

## 5. Ticket
Work item / issue within a project.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `issueId` | String | required | Human id, e.g. `ABC-1` |
| `issueNumber` | Number | required | Numeric portion, per-project incrementing |
| `title` | String | required, trimmed | |
| `description` | String | default `""` | |
| `projectId` | ObjectId → Project | required | |
| `assigneeId` | ObjectId → User | default `null` | Must be an assignable project member |
| `reporterId` | ObjectId → User | required | Creator |
| `status` | String (enum) | `OPEN` \| `IN_PROGRESS` \| `IN_REVIEW` \| `DONE` \| `CLOSED`, default `OPEN` | |
| `priority` | String (enum) | `LOW` \| `MEDIUM` \| `HIGH` \| `CRITICAL`, default `MEDIUM` | |
| `estimateHours` | Number | default `0`, min `0` | |
| `timeSpentHours` | Number | default `0`, min `0` | |
| `dueDate` | Date | default `null` | |
| `order` | Number | default `0` | Manual drag-and-drop ordering |
| `closedAt` | Date | default `null` | |
| `isClosed` | Boolean | default `false` | Kept in sync with `CLOSED` status |

**Indexes:**
- `{ projectId: 1, issueNumber: 1 }` **unique** — issue numbers unique per project.
- `{ projectId: 1, order: 1 }` — supports ordered board queries.

---

## 6. TicketActivity
Immutable audit/timeline entry; one document per tracked change.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `ticketId` | ObjectId → Ticket | required | |
| `projectId` | ObjectId → Project | required | Enables project-wide activity feed |
| `userId` | ObjectId → User | required | Actor |
| `type` | String (enum) | `CREATED` \| `ASSIGNEE_CHANGED` \| `STATUS_CHANGED` \| `PRIORITY_CHANGED` \| `ESTIMATE_CHANGED` \| `TIME_LOGGED` \| `CLOSED` | |
| `field` | String | default `null` | Changed field name (for `*_CHANGED`) |
| `oldValue` | String | default `null` | Stored as string for uniform display |
| `newValue` | String | default `null` | |
| `message` | String | default `""` | Pre-rendered human-readable summary |

**Indexes:** `{ ticketId: 1, createdAt: -1 }` — newest-first timeline per ticket.

---

## 7. Counter
Generic atomic sequence generator. Used for per-project incrementing ticket numbers.

| Field | Type | Constraints / Default | Notes |
|---|---|---|---|
| `name` | String | required | Sequence name, e.g. `"ticketIssue"` |
| `scope` | ObjectId | required | Parent entity (project id) — makes numbering per-project |
| `seq` | Number | default `0` | Current value |

**Indexes:** `{ name: 1, scope: 1 }` **unique**.
**Static:** `getNextSequence(name, scope)` — atomic `findOneAndUpdate` with `$inc` + `upsert`.

---

## Roles Reference

| Scope | Roles |
|---|---|
| Organization (`User.role`) | `MANAGER`, `LEAD`, `MEMBER` |
| Project (`ProjectMember.role`) | `PROJECT_OWNER`, `PROJECT_MAINTAINER`, `PROJECT_EXECUTOR` |
| Assignable to tickets | `PROJECT_OWNER`, `PROJECT_MAINTAINER`, `PROJECT_EXECUTOR` |
