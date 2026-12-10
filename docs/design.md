# Design

Main design doc: `<link to docs/design.md in the backend repository>`. It owns the product
overview, users, data model, API contract, permissions and operations. This file covers only what
the frontend adds.

Not here: why the stack was chosen ([docs/decisions](decisions/)), how to run the app
([README](../README.md)) and the code rules ([AGENTS.md](../AGENTS.md)).

## Routes and screens per role

List each role, the routes in [src/routes](../src/routes/) it can open, and what each screen is
for.

## Server and client state

Name the backend endpoints each screen reads and writes, and any state that is neither server data
nor in the URL ([ADR 006](decisions/006-server-state-in-tanstack-query.md)). Endpoints are the
`endpoint()` definitions next to each route, typed from the backend's OpenAPI document
([ADR 014](decisions/014-api-types-from-openapi.md)); the `/notes` example reads `GET /notes`.

## UI flows

Draw each main task as steps across screens in a mermaid diagram, taken from the real screens once
they settle.

## UI risks

List what could hurt users or the schedule on the frontend (long lists, slow networks, long Thai
text, browser support) and how each is handled.
