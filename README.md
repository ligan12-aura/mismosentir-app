# mismosentir

Charts y setlists del equipo de alabanza mismosentir: https://ligan12-aura.github.io/mismosentir-app/

- `npm run dev`: la app contra Supabase (proyecto `charts-app`)
- `npm run demo`: la app con los charts locales, sin cuenta. Con `?rol=equipo` se ve como el equipo
- `npm test`: revisa que todos los charts locales se lean y transpongan bien
- `npm run charts`: genera `supabase/datos_iniciales.sql` desde `charts/*.txt`

`charts/` no se sube porque el repositorio es público. Los permisos (admin edita, equipo lee y edita letras) están en `supabase/migrations`.
Cada push a `main` publica la app.
