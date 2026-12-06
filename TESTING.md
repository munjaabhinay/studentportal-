# Test plan

## Automated

```bash
npm test
npm run build
```

The unit tests cover input validation, rate limiting, the same-origin check, course validation and the default name taken from an email. They don't need a database.

## Manual checks (against a test Supabase project)

Run the migration, start `npm run dev:api` and `npm run dev`, then check each of these.

### Accounts
| Step | Expected |
|---|---|
| `/api/health` | `status: ok`, `database: connected` |
| Sign up with an email and password | Lands on the student dashboard. No code or extra step |
| Sign up again with the same email | "An account with this email already exists", with a link to sign in |
| Sign up with a weak password (`abcdefgh`) | Rejected: needs a letter and a number |
| Sign in with the wrong password 5 times | The 5th attempt locks the account for 15 minutes |
| Sign in with the right password | Works. Refreshing the page keeps you signed in |
| Change password on Profile | Works. Other browsers or devices are signed out |
| Sign out | Back at the login page. `/dashboard` redirects to login |
| Signing up with the email of a migrated (no-password) account | The account gets the new password and becomes a student |

### Students
| Step | Expected |
|---|---|
| Courses page: search, filters, sort, "My courses only" | The list updates instantly |
| Enroll, then drop | Badge, seat count and dashboard update. Dropping asks for confirmation |
| Enroll in a full course | The button says Full. The API returns 409 |
| Open `/admin` | "Administrators only" |
| Call `POST /api/courses` with DevTools | 403 |

### Admins
| Step | Expected |
|---|---|
| Overview | Stats, popular courses and recent activity are shown |
| Create, edit and delete a course | Works. Each action appears in the activity log |
| Course page → Enrolled students → Export CSV | A CSV file downloads |
| Users → edit name, email, role or status | Saved. A disabled user is signed out and can't sign in |
| Users → Set password | The user can sign in with the new password |
| Demote, disable or delete the last admin | 409 "The last administrator…" |
| Edit your own row | Role and status can't be changed |

### General
- Dark mode toggle persists after a page reload.
- The layout works at phone width: the menu button opens the sidebar.
- In the browser Network tab, no response contains a `password_hash`.
