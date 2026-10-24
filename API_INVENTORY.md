# API and Firebase inventory

This document records the backend calls found in the source tree to support the planned Firebase-to-Core-API migration. It describes current behavior only; it does not define Core API routes. Firebase SDK operations are listed as logical operations because they do not use application-owned REST endpoints.

## Summary

- Most application data is read and written directly through Firebase Realtime Database (RTDB).
- Wallet transactions use Cloud Firestore.
- Authentication uses Firebase Auth (email/password and Google popup).
- One legacy Axios call targets `POST http://localhost:4000/getBillList`; its previous Vercel URL is commented out.
- No Core API base URL or active Core API endpoint was found in `src`.

## Existing HTTP API

| Method | URL | Purpose | Auth / notes | Source |
|---|---|---|---|---|
| POST | `http://localhost:4000/getBillList` | Fetches bill list | `Authorization` header is set from `localStorage.getItem("token")`; no request body is specified. Localhost-only URL. A former `https://vtrans-microservice.vercel.app/getBillList` and env-based URL are commented out. | `src/hook/bill/_useBilEntryListData.ts` |

Generic Axios wrapper: `src/hook/common/getAxios.ts` sends an `AxiosRequestConfig` and returns response data/loading/error information. The bill-list hook is its only active API caller found.

## Firebase services and data operations

### Authentication

| Operation | Current behavior | Source |
|---|---|---|
| Email/password sign-in | Calls `signInWithEmailAndPassword(auth, email, password)`; gets an ID token and stores it in `sessionStorage` as `firebaseToken`. | `src/hook/auth/useFirebaseAuth.ts` |
| Email/password registration | Calls `createUserWithEmailAndPassword`, then sets `displayName` using `updateProfile`. | `src/hook/auth/useFirebaseAuth.ts` |
| Google sign-in | Opens Firebase Google OAuth popup via `signInWithPopup`; returns user or logs an error. | `src/config/firebase.ts` |
| Sign-out | Calls Firebase `signOut`. | `src/config/firebase.ts` |
| Current-user state | Components use `auth.currentUser`; `LoginButton` subscribes via `onAuthStateChanged`. | `src/common/constant/constant.ts`, `src/pages/auth/LoginButton.tsx`, sidebar components |

Migration needs to decide Core API login/registration/token/refresh/logout contract and whether Google OAuth remains client-side or is exchanged with Core API. The current `firebaseToken` session key is distinct from the legacy bill-list `token` localStorage key.

### Realtime Database (RTDB)

Database paths are declared in `src/common/constant/constant.ts`:

| Path | Data area | Operations currently used | Main source files |
|---|---|---|---|
| `wallet/masters` | Master records (party, truck, location, income type, proprietor) | List/read, create (`push`), partial update, delete. Also read by master-data hook, daily-entry form, dashboard and bill-entry flow. | `src/services/masterService.ts`, `src/hook/useMasterData.tsx`, `src/pages/master/MasterEntryPage.tsx`, `src/pages/billEntry/_billEntryPage.tsx`, `src/common/component/dailyEntry/index.tsx`, `src/common/component/wallet/dashboard/index.tsx` |
| `wallet/bills` | Bills and bill particulars | List/read, create, update, realtime subscribe (`onValue`), partial updates to bill/particular records; client filters `isTrash`. Dashboard and bill-entry detail also read this path. | `src/hook/useBillEntryListData.tsx`, `src/pages/billEntry/billEntryList.tsx`, `src/pages/billEntry/_billEntryPage.tsx`, `src/common/component/wallet/dashboard/index.tsx` |
| `wallet/incomes` | Income details | List/read, create, update, delete. | `src/pages/income/IncomeDetailsPage.tsx` |
| `wallet/BankTransaction` | Bank transactions | List/read, create, update; read to derive ledger rows and dashboard totals. | `src/common/component/wallet/bankTransactions/BankTransactionList.tsx`, `src/common/component/wallet/bankTransactions/BankTransactionForm.tsx`, `src/pages/billEntry/billEntryList.tsx`, `src/common/component/wallet/dashboard/index.tsx` |
| `wallet/dailyEntries` | Daily entries | List/read one, create, update, delete. Create adds `createdAt: Date.now()`; list normalizes missing `otherExpenses` to `[]`. | `src/services/dailyEntryService.ts`, `src/common/component/dailyEntry/index.tsx` |
| `wallet/user/{uid}` | User/profile/log data | Writes/replaces user record using `set`. | `src/pages/index.tsx`, `src/pages/wallet/index.tsx` |

`src/pages/party/PartyDetailsPage.tsx` accesses `dataBranch.master` for party records. `src/pages/master/MasterEntryPage.tsx` and `masterService.ts` both implement master CRUD, so migration should consolidate around a shared contract.

### Cloud Firestore

| Collection path | Operations currently used | Source |
|---|---|---|
| `incomeTransaction` | Fetch all documents; when an `id` argument is supplied, fetch the nested collection `incomeTransaction/{id}`. Create a document in the top-level collection with `addDoc`. | `src/hook/walletTranscation/fetchTransaction.ts`, `src/hook/walletTranscation/saveAddEditTransaction.ts` |

Note: Despite the `fetchTransactions(id?)` name, the `id` branch reads a subcollection under that ID rather than fetching a single document. Confirm intended semantics during migration.

## Migration planning checklist

- Define Core API routes and request/response schemas for authentication, masters, bills/particulars, incomes, bank transactions, daily entries, wallet transactions and user profile/log data.
- Decide how to replace RTDB-generated keys, partial updates, deletes, and the bill-list realtime subscription (polling, refresh, SSE/WebSocket, or another mechanism).
- Define filtering/pagination for bill `isTrash` behavior and any dashboard aggregations currently computed client-side.
- Confirm the intended Firestore transaction lookup behavior for `fetchTransactions(id?)`.
- Standardize token storage and the `Authorization` format; replace localhost URL configuration with environment-based Core API configuration.
- Treat the Firebase API key currently present in `src/config/firebase.ts` as client configuration, and move service secrets (if any) out of the frontend.

## Scope and caveats

Inventory covers active source references under `src`; dependency lockfiles, generated output, external hyperlinks, and commented-out code are not counted as active APIs. RTDB and Firestore entries are logical backend operations, not literal HTTP endpoint paths. Firebase SDK imports in components may also be type-only or auth-state usage rather than independent endpoint calls.
