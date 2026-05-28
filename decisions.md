# Assignment Implementation Decisions

## Scope

The README requested three backend changes:

1. Add `verifyIsSameUser` middleware to the `getUser` API.
2. Add validation for `createClient` and `createEmployee`.
3. Add an `updateUser` API endpoint with validation.

The implementation keeps the existing Express/Mongoose architecture and adds the missing behavior without changing the public API shape already used by the frontend.

## Decisions Made

### 1. Authorization for user access

Added `verifyIsSameUser` in `server/middleware/auth.js`.

Decision:

- A user can access or update their own record.
- Managers and super admins can access or update any user record.
- Other users receive a `403` response.

### 2. New update user endpoint

Added:

```http
PUT /api/v1/user/update/:userId
```

Decision:

- The endpoint uses `verifyToken` and `verifyIsSameUser`.
- Only safe profile fields can be updated:
  - `firstName`
  - `lastName`
  - `username`
  - `phone`
  - `city`
  - `CNIC`
  - `email`
- Fields like `role`, `password`, `_id`, and `uid` are ignored by the generic update endpoint.

### 3. Centralized user validation

Added `server/utils/userValidation.js`.

Decision:

- User input is sanitized before database writes.
- Names and usernames are trimmed.
- Emails are normalized.
- Phone numbers are normalized by removing spaces, parentheses, and hyphens.
- Validation is reused across create and update operations.


### 4. Create client validation

`createClient` now validates:

- `firstName`
- `lastName`
- `username`
- `phone`
- optional `email`

Decision:

Clients are always created with `role: 'client'` on the server, regardless of request body data.


### 5. Create employee validation

`createEmployee` now validates the same profile fields as clients plus `password`.

Decision:

- Password must be between 8 and 128 characters.
- The password is hashed before saving.
- The password hash is not returned in the response.
- Employees are always created with `role: 'employee'` on the server.


### 6. Duplicate user checks

Added duplicate checks for:

- `username`
- `phone`
- non-empty `email`

Decision:

The same duplicate logic is used for create and update. During update, the current user's own existing values are allowed.


### 7. Password-safe API responses

Added `toSafeUser` helper to strip `password` from returned user documents.

Decision:

The assignment-related user responses now avoid returning password hashes. Nearby user list/update/delete responses were also tightened because they used the same controller and exposed the same kind of sensitive data.


## Issues Found And Fixed

### Missing backend route for frontend update call

Issue:

The frontend already had:

```js
PUT /user/update/:userId
```

but the backend did not define that route.

Fix:

Added `router.put('/update/:userId', verifyToken, verifyIsSameUser, updateUser)` in `server/routes/user.js`.

### `getUser` lacked same-user authorization

Issue:

Any authenticated user could fetch any user's record by ID.

Fix:

Added `verifyIsSameUser` to the route before `getUser`.

### Weak create validation

Issue:

`createClient` only checked duplicate email and did not validate required fields. `createEmployee` only checked duplicate username and did not validate email, phone, names, or password strength.

Fix:

Added reusable validation for client and employee creation.

### Unsafe update payloads

Issue:

The missing `updateUser` endpoint could have been implemented with raw request-body updates, which would allow clients to change protected fields.

Fix:

Implemented whitelist-based updates. Only approved profile fields are accepted.

### Password hashes in responses

Issue:

User controller responses could include stored password hashes.

Fix:

Added `toSafeUser` and used it in the user controller responses touched by this assignment.

### Frontend edit email field bug

Issue:

`client/src/Pages/Users/Edit.jsx` used an undefined `handleChange` function for the email field.

Fix:

Changed it to the existing `handleInputChange` function.

### `filterUser` query bug

Issue:

`filterUser` awaited `User.find()` too early, then attempted to continue chaining query methods. It also used `isValidDate` without importing it.

Fix:

Imported `isValidDate`, kept the query chain as a Mongoose query, then executed it once at the end.

### New employees not visible on the first page after refresh

Issue:

Newly created employees were saved successfully, but `getEmployees` returned MongoDB's natural order. With hundreds of employees, older records appeared on the first page and the new employee could be pushed to a later page after refresh.

Fix:

Sorted employee list responses by `createdAt: -1`, so newest employees appear first. Also updated the employee creation reducer to keep both `employees` and `allEmployees` in sync after a successful create.

### Create client API was not exposed in the UI

Issue:

The backend had a validated `createClient` API, but the Clients page topbar only showed search controls. The add button and modal existed only for Employees, so users could not manually exercise client creation from the app.

Fix:

Added a `CreateClient` modal, rendered an "Add New Client" action on the Clients page for non-employee users, and fixed the client create Redux action/reducer so the modal closes and the new client appears immediately in both `clients` and `allClients`. Client list responses are also sorted newest-first.

### Edit client action was missing from the Clients page

Issue:

The Clients page had unused edit modal state and an imported edit icon, but the table action column only rendered delete. That meant the new `updateUser` endpoint could be exercised for employees from the UI, but not for clients.

Fix:

Rendered the edit action for clients, reused the existing user edit modal, and made the modal label adapt between Client and Employee. The update/delete reducers now keep both visible and cached client/employee lists in sync.
