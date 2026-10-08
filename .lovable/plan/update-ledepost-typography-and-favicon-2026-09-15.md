# Update Ledepost typography and favicon

## Changes
- Replace Fira Mono with Roboto Mono throughout the interface while preserving existing mono text styling.
- Style every Ledepost wordmark in regular Lexend Deca and change bracketed `[ LEDEPOST ]` labels to `Ledepost`.
- Keep the adjacent `PROTOTYPE` badge in Roboto Mono.
- Replace the browser favicon with the uploaded Ledepost icon, optimized to a small square PNG.

## Technical details
- Load Roboto Mono and Lexend Deca alongside the existing Roboto and Roboto Serif families.
- Add a dedicated semantic wordmark font utility so branding remains distinct from interface labels.
- Update favicon metadata and remove the obsolete `.ico` fallback.
- Verify typography and icon rendering in the desktop and mobile views.
