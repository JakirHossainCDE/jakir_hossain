# Md. Jakir Hossain — research portfolio

A responsive academic portfolio for Earth observation, geospatial research and urban planning.

**Website:** https://jakirhossaincde.github.io/jakir_hossain/

## Pages

- `index.html`: introduction, selected projects, publications, experience, education, methods, awards and contact.
- `blog.html`: research notes and academic updates.
- `thesis.html`: CECLID thesis website, methods, scope, dashboard, full thesis, poster and code.
- `404.html`: a recovery page for broken URLs on GitHub Pages.

The site uses plain HTML, CSS and JavaScript. There is no build step, package installation, external font service or tracking script. Core content and navigation remain accessible without JavaScript.

## Preview locally

From the repository folder, run:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. The homepage also opens directly from `index.html`.

## Day and Night modes

The header provides labelled Day and Night controls. The initial theme follows the device preference; an explicit choice is remembered locally. Share a particular mode with `?theme=day` or `?theme=night` on any page. Theme selection runs before the stylesheet to avoid a flash of the wrong theme.

## Updating content

- Edit the relevant section in `index.html` and the research notes in `blog.html`.
- Replace `assets/docs/Md_Jakir_Hossain_CV.pdf` to update all CV download links.
- Maintain unique section IDs and project `data-category` values when changing navigation or projects.
- Update the count on the “All work” filter if the number of projects changes.
- Visual styles and responsive breakpoints are in `assets/portfolio.css`.
- The theme, mobile navigation, active-section indicator and project filters are in `assets/portfolio.js`.
- Update `sitemap.xml` after substantive content changes.

The original repository's legacy assets remain available; the redesigned pages load only the assets they reference. All asset paths are compatible with the `/jakir_hossain/` GitHub Pages project path. The custom 404 uses that project path explicitly.

## Content and image sources

The October 2026 refresh uses the supplied **MD_JAKIR_HOSSAIN_CV_26_FN(3).pdf** as the primary source for roles, dates, education, publications and qualifications. The downloadable PDF is an unchanged copy of that document.

The portrait (`assets/images/jakir-hossain-graduation.jpg`) is an unchanged copy of the supplied **E-portfollio photo.jpeg**, framed with CSS. Salzburg/JU Transport screenshots come from this repository. The CECLID screenshot comes from the author's [CECLID research repository](https://github.com/JakirHossainCDE/CECLID-Geovisualization-of-Climate-Change-in-Central-Europe-repo), at:

`Web/CECLID-Thesis-Website-main/CECLID-Thesis-Website-main/CECLID-Thesis-Website-main/assets/images/figures/final_dashboard_updated.png`

The urban and land illustrations are decorative SVG line drawings, not research maps or analytical results.

Recent publication details were cross-checked with the publishers:

- [Scientific Reports: Haor flash-flood assessment, 2026](https://doi.org/10.1038/s41598-026-66558-2)
- [Climate Resilience and Sustainability: Dhaka urban temperature, 2026](https://doi.org/10.1002/cli2.70042)

The CECLID and AGIT gallery ArcGIS items were confirmed publicly accessible during the refresh. External apps and publisher services are operated separately and may change independently of this site. Google Scholar may rate-limit automated requests.

The thesis page summarises content already public in the author’s CECLID research repository and links to its public thesis and poster PDFs. It does not depend on the older standalone thesis-site URL.

## Accessibility and verification

The design includes semantic landmarks, keyboard focus styles, a skip link, accessible navigation controls, reduced-motion support, descriptive image alternatives, and persistent Day and Night themes. Content is stored directly in HTML.

The October 2026 verification covered all three main pages at 320, 390, 768, 1024 and 1440 pixels, project filtering, theme persistence, mobile navigation and Escape dismissal, expandable content, unchanged-PDF download, and navigation with JavaScript disabled. Automated WCAG 2 A/AA and WCAG 2.1 AA checks were run with axe-core, alongside visual review. Automated checks do not replace a complete manual accessibility audit.

## Publishing

Commit the changes to the branch used by this repository's existing GitHub Pages configuration. No hosting migration or new deployment workflow is required. Keep `.nojekyll` in the published directory.

Last content review: **7 October 2026**.
