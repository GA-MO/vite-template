---
name: add-route
description: Add a page as a TanStack Router file route with loader, query, search params and the loading, empty, error and no-access states. Use when asked for a new page, a new screen or a new URL.
---

# Add a page

1. Create `src/routes/<path>.tsx` (`settings.tsx` serves `/settings`, `projects/$id.tsx` serves
   `/projects/:id`). The router plugin regenerates `src/routeTree.gen.ts` while `bun run dev`
   runs. Never edit that file.
2. Put route-only code in `src/routes/-<name>/`: the schema, the `queryOptions`, pure helpers
   and their tests. The `-` prefix keeps the router from treating it as a route.
3. Shape the route like `src/routes/index.tsx`:
   ```tsx
   export const Route = createFileRoute('/settings')({
     validateSearch: settingsSearchSchema,
     loaderDeps: ({ search }) => ({ state: search.state }),
     loader: ({ context, deps }) => context.queryClient.ensureQueryData(settingsQuery(deps.state)),
     pendingComponent: SettingsPending,
     errorComponent: SettingsError,
     component: SettingsPage
   })
   ```
   - The page reads data with `useSuspenseQuery(settingsQuery(state))`.
   - Search params use `z.catch(...)` fallbacks and include `state: previewStateSchema` so
     `?state=` previews work.
   - `SettingsPending` draws skeletons shaped like the page. `SettingsError` copies
     `ProjectsError`: reset the query error boundary, `router.invalidate()` on Retry, and the
     no-access message when `isAccessDenied(error)`.
   - Empty data renders `Card` with `state={{ kind: 'empty', ... }}` and a way out.
4. Link to it with `<Link to='/settings'>`. Paths are typed, so a wrong one fails `typecheck`.
5. Check: `bun run typecheck && bun run lint && bun run test`, then `ui-check` on the new URL
   with every `?state=`.
