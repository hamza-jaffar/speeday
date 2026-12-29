# IGZEKT / SPEEDAY — Merchant Portal

## Project Status & Development Roadmap

**Project:** IGZEKT / SPEEDAY Courier Management System
**Module:** Corporate / Merchant Portal
**Project Type:** Full-Stack Web Application
**Development Deadline:** 4 Days
**Current Status:** Not Started
**Document:** Project Status & Implementation Tracker

---

# 1. Project Scope

## What We Are Building

We are building ONLY the Corporate / Merchant Portal for IGZEKT / SPEEDAY Courier Management System.

The Merchant Portal is a self-service web application for online sellers, e-commerce brands, and corporate shippers who use IGZEKT / SPEEDAY courier services.

Merchants will use the application to:

- Manage their shipments.
- Create single and bulk bookings.
- Generate and print Air Waybills (AWB).
- Track parcel deliveries.
- Manage failed deliveries and returns.
- View COD payments and settlements.
- Monitor courier charges and credit balances.
- Generate reports.
- Submit and manage complaints.
- Manage account settings and integrations.

## Explicitly Out of Scope

The following applications and modules are NOT part of this development:

- Super Admin Dashboard.
- Admin Portal.
- Branch Management Portal.
- Franchise Management Portal.
- Rider Application.
- Hub Staff Application.
- Finance/Admin Management Portal.
- Other merchant management dashboards.
- Global courier configuration and rate management.

These systems are external to the Merchant Portal.

The Merchant Portal will consume data and updates from the courier company's backend and operational systems through APIs.

---

# 2. Technology Stack

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Lucide React
- React Router
- Axios
- React Hook Form
- Zod
- Recharts
- TanStack Table

## Backend

- Core PHP
- PHP PDO
- REST API architecture
- MySQL

## Development Environment

- XAMPP
- MySQL
- PHP
- Node.js / npm

## Important Technical Decisions

1. Keep TypeScript. Do not convert the project to JavaScript.
2. Use Tailwind CSS for all styling.
3. Use reusable components and feature-based architecture.
4. Keep frontend and backend logically separated.
5. Use typed API interfaces so mock data can be replaced with real API responses easily.
6. Do not hardcode courier pricing, financial balances, or tracking events as production logic.
7. All merchant data must be isolated by authenticated merchant identity.
8. Never expose database credentials or secret API keys in frontend code.

---

# 3. Development Strategy

Because the project has a four-day deadline, development will follow an incremental full-stack approach.

We will NOT build the entire frontend first and then start the backend.

Instead:

1. Establish the application architecture and database foundation.
2. Build the UI for a feature.
3. Implement its corresponding PHP API.
4. Connect the frontend to the API.
5. Test the feature.
6. Move to the next feature.

This approach reduces integration problems and keeps the application functional throughout development.

For screens that depend on external courier operations or unavailable integrations, use clearly identified mock/demo data rather than pretending real operations are connected.

---

# 4. Application Modules

## 4.1 Authentication & Account Access

**Priority:** High

Requirements:

- [ ] Merchant login.
- [ ] Merchant logout.
- [ ] Forgot password.
- [ ] Password reset.
- [ ] Invalid credential handling.
- [ ] Suspended/deactivated account handling.
- [ ] Session management.
- [ ] Merchant name and ID in application header.
- [ ] Protected merchant routes.

## 4.2 Merchant Dashboard

**Priority:** High

Requirements:

- [ ] Total bookings.
- [ ] Booked shipments.
- [ ] Picked-up shipments.
- [ ] Received at hub.
- [ ] In-transit shipments.
- [ ] Out-for-delivery shipments.
- [ ] Advice-needed shipments.
- [ ] Delivered shipments.
- [ ] Returned shipments.
- [ ] Cancelled shipments.
- [ ] Unsettled COD.
- [ ] COD settled this month.
- [ ] Last payout.
- [ ] Credit balance.
- [ ] Credit paid.
- [ ] Credit pending.
- [ ] Outstanding invoices.
- [ ] Delivery success rate.
- [ ] Return ratio.
- [ ] City-wise delivery performance.
- [ ] Courier-wise delivery performance.
- [ ] Monthly booking trends.
- [ ] Recent shipments.
- [ ] Pending merchant actions.
- [ ] Recent support replies.
- [ ] Dashboard CSV/Excel export.

## 4.3 Single Shipment Booking

**Priority:** Critical

Requirements:

- [ ] Shipper details.
- [ ] Receiver name.
- [ ] Primary mobile number.
- [ ] Alternate mobile number.
- [ ] Destination city.
- [ ] Delivery address.
- [ ] Service type.
- [ ] Weight.
- [ ] Piece count.
- [ ] Dimensions.
- [ ] Contents/item description.
- [ ] Order reference.
- [ ] COD amount.
- [ ] Packaging selection.
- [ ] Special service selection.
- [ ] Declared value for insurance.
- [ ] Delivery preferences.
- [ ] Rider instructions.
- [ ] Live charge calculation.
- [ ] Separate courier charges and COD display.
- [ ] AWB preview.
- [ ] Booking submission.
- [ ] Unique CN generation.
- [ ] Printable 4×6 AWB.
- [ ] Booking confirmation.
- [ ] Book another shipment.

## 4.4 Bulk Shipment Booking

**Priority:** High

Requirements:

- [ ] Download Excel/CSV template.
- [ ] Upload XLSX file.
- [ ] Upload XLS file.
- [ ] Upload CSV file.
- [ ] Validate required fields.
- [ ] Validate phone numbers.
- [ ] Validate destination cities.
- [ ] Validate weight and pieces.
- [ ] Validate COD values.
- [ ] Detect duplicate order references.
- [ ] Display row-level errors.
- [ ] Allow correction/removal of invalid rows.
- [ ] Confirm valid bookings.
- [ ] Generate unique CN numbers.
- [ ] Download booking results.

## 4.5 Shipment History

**Priority:** Critical

Requirements:

- [ ] Shipment listing.
- [ ] Search by CN.
- [ ] Search by receiver.
- [ ] Search by mobile.
- [ ] Search by order reference.
- [ ] Filter by shipment stage.
- [ ] Filter by destination city.
- [ ] Filter by date range.
- [ ] Display courier charges.
- [ ] Display COD amount.
- [ ] Display COD payment status.
- [ ] View shipment details.
- [ ] View tracking history.
- [ ] Print AWB.
- [ ] Cancel eligible shipment.
- [ ] Cancellation reason.
- [ ] Bulk selection.
- [ ] Bulk printing.
- [ ] Bulk cancellation.
- [ ] Export CSV/Excel.

## 4.6 Load Sheets

**Priority:** Medium

Requirements:

- [ ] List unassigned shipments.
- [ ] Select eligible shipments.
- [ ] Generate load sheet.
- [ ] Calculate total shipments.
- [ ] Calculate total pieces.
- [ ] Calculate total weight.
- [ ] Display destinations.
- [ ] Calculate total COD.
- [ ] Print A4 load sheet.
- [ ] View historical load sheets.
- [ ] Reprint previous load sheets.
- [ ] Display load sheet status.

## 4.7 Shipper Advice

**Priority:** Medium

Requirements:

- [ ] Waiting advice queue.
- [ ] Display failed delivery reason.
- [ ] Display delivery attempts.
- [ ] Display waiting duration.
- [ ] Display receiver details.
- [ ] Try Again action.
- [ ] Correct mobile number.
- [ ] Update delivery address.
- [ ] Select preferred delivery day.
- [ ] Add rider instructions.
- [ ] Return to Me action.
- [ ] Return confirmation.
- [ ] Answered advice history.

## 4.8 Returns Management

**Priority:** Medium

Requirements:

- [ ] All returns.
- [ ] On the way back.
- [ ] At your branch.
- [ ] Handed over.
- [ ] Search and filters.
- [ ] Return details.
- [ ] Failed delivery reason.
- [ ] Parcel information.
- [ ] Handover verification details.
- [ ] WhatsApp OTP details.
- [ ] Handover date.
- [ ] Receipt number.
- [ ] Export returns.

## 4.9 Shipment Tracking

**Priority:** High

Requirements:

- [ ] Search by CN.
- [ ] Search by mobile.
- [ ] Search by receiver.
- [ ] Search by city.
- [ ] Search by order reference.
- [ ] Multiple matching results.
- [ ] Current shipment status.
- [ ] Origin and destination.
- [ ] Booking timestamp.
- [ ] Tracking timeline.
- [ ] Location/hub details from recorded events.
- [ ] Shipment information.
- [ ] Financial information.
- [ ] Copy CN.
- [ ] Print AWB.
- [ ] Contextual advice/cancellation/return links.

Important: Never fabricate tracking events, locations, or estimated delivery times.

## 4.10 COD Payments

**Priority:** High

Requirements:

- [ ] Unsettled COD summary.
- [ ] Settled COD this month.
- [ ] Last payout.
- [ ] COD in transit.
- [ ] Settlement history.
- [ ] Payout ID.
- [ ] Payment date.
- [ ] Bank reference.
- [ ] Shipment count.
- [ ] Payout amount.
- [ ] Payout details.
- [ ] Masked bank account.
- [ ] Included shipment list.
- [ ] Unpaid COD shipments.
- [ ] CSV export.

## 4.11 COD Ledger & Credit Ledger

**Priority:** High

### COD Ledger

- [ ] Opening balance.
- [ ] COD collected.
- [ ] Paid to bank.
- [ ] Closing balance.
- [ ] Transaction history.
- [ ] Running balance.
- [ ] Payout references.
- [ ] CSV/Excel export.
- [ ] Print ledger.

### Credit Ledger

- [ ] Total courier charges.
- [ ] Credit paid.
- [ ] Credit pending.
- [ ] Current outstanding.
- [ ] Invoice ID.
- [ ] Invoice due date.
- [ ] Transaction history.
- [ ] Running balance.
- [ ] Invoice listing.
- [ ] Paid/Due status.
- [ ] Payment references.
- [ ] CSV/Excel export.

Important: COD and Credit must always remain separate financial systems.

## 4.12 Reports & Exports

**Priority:** Medium

Requirements:

- [ ] Shipments by stage.
- [ ] City performance.
- [ ] Courier performance.
- [ ] Returns report.
- [ ] Cancelled shipments report.
- [ ] COD settlements report.
- [ ] Unpaid COD report.
- [ ] Credit invoices report.
- [ ] Date filters.
- [ ] City filters.
- [ ] Summary totals.
- [ ] Print/PDF.
- [ ] Excel/CSV export.

## 4.13 Complaints & Customer Support

**Priority:** Medium

Requirements:

- [ ] Complaint listing.
- [ ] New complaint.
- [ ] Complaint categories.
- [ ] Associate CN with complaint.
- [ ] Complaint description.
- [ ] Image/PDF evidence upload.
- [ ] Urgent complaint flagging.
- [ ] Ticket status.
- [ ] Complaint details.
- [ ] Conversation history.
- [ ] Support replies.
- [ ] Merchant replies.
- [ ] Reopen resolved complaint.
- [ ] Unread reply indicator.
- [ ] Resolution notes.

## 4.14 Account Settings

**Priority:** Medium

### Account Profile

- [ ] Display business details.
- [ ] Display merchant ID.
- [ ] Display contact details.
- [ ] Display pickup address.
- [ ] Display bank information.
- [ ] Contact change request.
- [ ] Bank change request.
- [ ] Mandatory request reason.
- [ ] Change request history.
- [ ] Withdraw pending requests.

### Printing Preferences

- [ ] 4×6 label size.
- [ ] A4 four labels per sheet.
- [ ] A4 two labels per sheet.
- [ ] Copies per parcel.
- [ ] Consignee-only printing.

### Shopify Integration

- [ ] Connect Shopify store.
- [ ] Display connection status.
- [ ] Display connection date.
- [ ] Automatic synchronization toggle.
- [ ] Disconnect store.
- [ ] Disconnect confirmation.

### API Keys

- [ ] Create named API key.
- [ ] Display generated secret once.
- [ ] Copy API key.
- [ ] Mask stored keys.
- [ ] List active keys.
- [ ] List revoked keys.
- [ ] Revoke API key.
- [ ] Revocation confirmation.

### Password Management

- [ ] Change password.
- [ ] Validate current password.
- [ ] Validate new password.
- [ ] Confirm new password.

---

# 5. Frontend Architecture

Recommended feature-based structure:

```text
src/
├── app/
│   ├── router.tsx
│   ├── providers.tsx
│   └── layouts/
│       ├── AuthLayout.tsx
│       └── MerchantLayout.tsx
│
├── components/
│   ├── ui/
│   ├── shared/
│   ├── tables/
│   └── forms/
│
├── features/
│   ├── auth/
│   ├── dashboard/
│   ├── bookings/
│   ├── bulk-booking/
│   ├── shipments/
│   ├── tracking/
│   ├── load-sheets/
│   ├── shipper-advice/
│   ├── returns/
│   ├── cod/
│   ├── ledgers/
│   ├── reports/
│   ├── complaints/
│   └── settings/
│
├── services/
│   ├── api.ts
│   └── mock/
│
├── hooks/
├── lib/
├── types/
└── main.tsx
```

---

# 6. Backend Architecture

Recommended backend structure:

```text
backend/
├── public/
│   └── index.php
│
├── config/
│   └── database.php
│
├── routes/
│   ├── auth.php
│   ├── dashboard.php
│   ├── shipments.php
│   ├── bookings.php
│   ├── tracking.php
│   ├── load-sheets.php
│   ├── shipper-advice.php
│   ├── returns.php
│   ├── cod.php
│   ├── ledgers.php
│   ├── reports.php
│   ├── complaints.php
│   └── settings.php
│
├── controllers/
├── services/
├── repositories/
├── middleware/
├── validators/
├── models/
├── helpers/
├── storage/
└── .env
```

All backend queries must be scoped to the authenticated merchant.

---

# 7. Database Planning

Initial database entities:

- merchants
- users
- shipments
- shipment_events
- shipment_items
- load_sheets
- load_sheet_shipments
- shipper_advices
- returns
- cod_settlements
- cod_ledger_entries
- credit_ledger_entries
- invoices
- complaints
- complaint_messages
- change_requests
- api_keys
- shopify_connections

Additional supporting tables may include:

- cities
- courier_services
- packaging_types
- special_services
- merchant_preferences
- password_reset_tokens
- audit_logs

Database relationships, indexes, foreign keys, constraints, and financial transaction integrity must be considered during implementation.

---

# 8. Four-Day Development Schedule

## DAY 1 — Foundation & Initial Modules

- [ ] Initialize React + TypeScript + Vite.
- [ ] Configure Tailwind CSS.
- [ ] Configure shadcn/ui.
- [ ] Set up application routing.
- [ ] Create global theme and design system.
- [ ] Build responsive merchant layout.
- [ ] Build sidebar and header.
- [ ] Build reusable UI components.
- [ ] Design MySQL database foundation.
- [ ] Implement authentication API.
- [ ] Build login page.
- [ ] Build merchant dashboard.
- [ ] Connect dashboard to backend.

**Target:** Application foundation, authentication, dashboard.

## DAY 2 — Core Shipment Operations

- [ ] Implement shipment database/API.
- [ ] Build single booking form.
- [ ] Implement booking validation.
- [ ] Implement charge calculation.
- [ ] Generate unique CN numbers.
- [ ] Build AWB preview and printing.
- [ ] Build shipment history.
- [ ] Implement search and filtering.
- [ ] Build shipment details.
- [ ] Implement cancellation rules.
- [ ] Build shipment tracking timeline.
- [ ] Connect shipment screens to backend.

**Target:** Working single booking, shipment history and tracking.

## DAY 3 — Bulk & Operational Modules

- [ ] Build bulk booking wizard.
- [ ] Implement Excel/CSV upload.
- [ ] Implement row-level validation.
- [ ] Implement batch booking.
- [ ] Build load sheets.
- [ ] Build A4 load sheet printing.
- [ ] Build shipper advice.
- [ ] Implement reattempt/return decisions.
- [ ] Build returns management.
- [ ] Connect available backend endpoints.

**Target:** Working bulk booking and core operational workflows.

## DAY 4 — Financials, Management & Final Testing

- [ ] Build COD payments.
- [ ] Build COD ledger.
- [ ] Build credit ledger.
- [ ] Build invoices.
- [ ] Build reports.
- [ ] Build complaints and support.
- [ ] Build account settings.
- [ ] Build printing preferences.
- [ ] Build API key management.
- [ ] Build Shopify connection interface.
- [ ] Implement responsive fixes.
- [ ] Test authentication.
- [ ] Test merchant data isolation.
- [ ] Test booking workflows.
- [ ] Test financial calculations.
- [ ] Test printing and exports.
- [ ] Fix critical bugs.

**Target:** Complete the required portal scope to the maximum feasible level and deliver a tested application.

---

# 9. Critical Business Rules

1. Merchants can access only their own records.
2. Merchants cannot configure courier rates or financial formulas.
3. Merchants cannot manually change internal tracking events.
4. Merchants cannot mark shipments delivered or returned.
5. Shipment cancellation requires eligibility and a reason.
6. Cancelled shipments must be removed from load sheets.
7. Cancelled shipments must not contribute to courier credit charges.
8. COD and Credit ledgers must remain separate.
9. Verified business and bank details require administrative approval for changes.
10. API secrets must only be displayed once.
11. Tracking must only show recorded events.
12. Financial settlements must not be manually created or altered by merchants.
13. Suspended accounts must lose access to active sessions and API credentials.
14. All important merchant actions must be audited.

---

# 10. UI/UX Standards

Brand colors:

- Primary Orange: `#EB6119`
- Black: `#111111`
- Background: Light cream / white.

Design requirements:

- Responsive desktop, tablet, and mobile layouts.
- Collapsible desktop sidebar.
- Mobile navigation drawer.
- Clear typography and visual hierarchy.
- Consistent status badges.
- Readable tables.
- Tabular numerals for financial amounts and CN numbers.
- Clear distinction between COD and courier charges.
- Visible input labels.
- Keyboard accessibility.
- WCAG 2.1 AA contrast targets.
- Consistent loading states.
- Empty states.
- Error states.
- Success confirmations.
- No-search-results states.
- Confirmation dialogs for sensitive actions.

---

# 11. API & Integration Strategy

Frontend and backend should communicate through a centralized API service.

Use a development/mock data layer where external courier systems are not available.

The backend must be designed to support future synchronization with:

- Courier operational systems.
- Rider/hub tracking events.
- Finance settlements.
- Support responses.
- Retail branch bookings.
- Shopify orders.

Do not claim these integrations are operational until actual connections exist.

---

# 12. Current Project Progress

| Area                     | Status      |
| ------------------------ | ----------- |
| Project setup            | Not Started |
| Design system            | Not Started |
| Application layout       | Not Started |
| Authentication           | Not Started |
| Dashboard                | Not Started |
| Single booking           | Not Started |
| Bulk booking             | Not Started |
| Shipment history         | Not Started |
| Tracking                 | Not Started |
| Load sheets              | Not Started |
| Shipper advice           | Not Started |
| Returns                  | Not Started |
| COD payments             | Not Started |
| COD ledger               | Not Started |
| Credit ledger            | Not Started |
| Reports                  | Not Started |
| Complaints               | Not Started |
| Account settings         | Not Started |
| Database                 | Not Started |
| PHP API                  | Not Started |
| Frontend/API integration | Not Started |
| Final testing            | Not Started |

---

# 13. Important Development Guidelines

- Follow the supplied Merchant Portal Requirements Specification.
- Do not develop any out-of-scope administrative or operational portal.
- Do not unnecessarily overengineer.
- Prioritize working business workflows over decorative UI.
- Keep components reusable.
- Keep API logic separate from UI components.
- Validate all inputs on the backend.
- Enforce merchant ownership in every relevant backend query.
- Use database transactions for operations involving multiple related records.
- Never expose sensitive information.
- Use realistic demo data only where actual external data is unavailable.
- Do not fabricate successful financial transactions, payouts, or courier tracking events.
- Keep this document updated after completing each module.

---

# 14. Definition of Done

A module can be marked complete only when:

1. Its UI is implemented.
2. Its validation works.
3. Its backend/API is implemented where required.
4. Frontend and backend are connected where available.
5. Merchant ownership restrictions are enforced.
6. Loading, empty, success, and error states are handled.
7. Its main workflow has been tested.
8. Responsive layouts have been checked.

A UI-only implementation must be marked as `UI Complete`, not `Fully Complete`.

---

**Last Updated:** 2026-12-29
**Project Owner:** IGZEKT / SPEEDAY
**Development Focus:** Merchant Portal Only
**Deadline:** Four Days
