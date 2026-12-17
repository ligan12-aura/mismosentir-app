# mismosentir

Charts y setlists para equipos de alabanza: https://ligan12-aura.github.io/mismosentir-app/

- `npm run dev`: la app contra Supabase (proyecto `charts-app`)
- `npm run demo`: la app con los charts locales, sin cuenta. Con `?rol=equipo`, `lider`, `charts` o `solo` se ve como esa persona
- `npm test`: revisa que todos los charts locales se lean y transpongan bien
- `npm run charts`: genera `supabase/datos_iniciales.sql` desde `charts/*.txt`

`charts/` no se sube porque el repositorio es público. Los permisos (integrante, líder, editor de charts y admin) están en `supabase/migrations`.
Cada push a `main` publica la app.
