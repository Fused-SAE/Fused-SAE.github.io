# Fused Kernels for Training Sparse Autoencoders: project page

A single-page site about the project. It is plain HTML, CSS and JavaScript, with no build step and no
external dependencies.

```
index.html          the page
assets/style.css    styles, light and dark theme
assets/main.js      diagrams, the interactive per-tile demo and the charts
assets/report.pdf   the report
assets/slides.pdf   the final slides
.nojekyll           tells GitHub Pages to serve the files as they are
```

## Publish on GitHub Pages under an organization

1. Create the organization on GitHub, for example `fused-sae`.
2. In the organization, create a public repository named exactly `<org>.github.io`, for example
   `fused-sae.github.io`.
3. Upload the contents of this folder (not the folder itself) to the root of the `main` branch:

   ```sh
   cd site
   git init -b main
   git add .
   git commit -m "Project page"
   git remote add origin https://github.com/<org>/<org>.github.io.git
   git push -u origin main
   ```

4. In the repository, open Settings, then Pages. Set the source to "Deploy from a branch", with branch
   `main` and folder `/ (root)`.
5. After a minute, the page is live at `https://<org>.github.io`.

To publish it as a project page instead, at `https://<org>.github.io/<repo>`, push the same files to
any repository and choose the same Pages settings. All paths in the page are relative, so both work.

## Preview locally

Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit
`http://localhost:8000`.

## Data

Every number in the charts comes from the report (`assets/report.pdf`). The data sits at the top of
each chart function in `assets/main.js`, next to the number of the report table it comes from.
