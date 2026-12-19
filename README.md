# QRD Lab website

Static website of the Quantum Real-Time Dynamics Laboratory (Korea University).
No database, no build step, no external libraries. **All text and lists live in
one file: `data/content.json`.**

```
QRDWebpage/
├── index.html        Main: group description, news, grants, conferences and workshops
├── members.html      Members with photo, ORCID, e-mail, CV, awards, publications, talks
├── research.html     Highlights and the full, filterable publication list
├── code.html         Code packages published on Zenodo
├── explore.html      Three interactive simulations
├── conduct.html      Code of Conduct
├── data/
│   ├── content.json        ★ edit this file ★
│   └── content.bundle.js   generated copy, only used when a page is opened from disk
├── css/style.css     look and feel: white page, square shapes, cut corner (colours and fonts at the top)
├── js/site.js        renders all pages from content.json
├── js/explore-core.js, js/explore.js   numerics and interface of the simulations
├── assets/           web-sized photos, event images, logos, favicon
├── Images/           original photos and logos (not used by the site directly)
└── tools/
    ├── preview.command   double-click: checks content.json, starts a local server, opens the browser
    ├── build_bundle.py   checks content.json and regenerates data/content.bundle.js
    └── make_photos.py    creates the small web images from the originals in Images/
```

## Editing content

Open `data/content.json` in a text editor. Lists are displayed in the order in
which they appear in the file, so new entries go at the top of their list.
Afterwards double-click `tools/preview.command`; it reports typos in the JSON
and missing files before it opens the site.

| What | Where in `content.json` |
|---|---|
| Group description, research themes | `main.about` |
| Row of counts under the title (labels; computed or fixed values) | `main.hero.numbers` |
| News | `main.news.items` |
| Grants (period as `YYYY-MM-DD`; the progress bar is computed from the dates) | `main.grants.items` |
| Conferences and workshops | `main.events.items` |
| Members, including their awards | `members.people` |
| Publications of all members | `research.publications` |
| Talks of all members | `talks.items` |
| Code packages on Zenodo | `code.items` |
| Texts of the interactive page | `explore.items` |
| Code of Conduct | `conduct.sections` |
| Menu, footer, contact address | `site` |

The main page, and the publication and talk lists of each member, show five
entries and a button that loads the next five (`site.page_size`). The full
publication list loads ten at a time (`site.publications_page_size`).

### Members

`name_ko` holds the name in Korean. If it is filled in, it is shown in
parentheses after the English name; leave it empty to show nothing.

Each person has an `id`. Publications and talks are not stored per person:
a publication lists the ids of the group members among its authors in
`members`, a talk names its speaker in `member`. The member page collects
them automatically. Empty fields (`"orcid": ""`, `"email": ""`, `"cv": ""`,
`"inspire": ""`) simply hide the corresponding button.

Awards are listed per person: `"awards": [{ "year": 2026, "title": "Poster Award", "text": "2026 KPS Fall Meeting, Jeju" }]`.
Members without awards show no awards block (set `members.show_empty_awards`
to `true` to show an empty one).

To keep the pages fast, the site never loads the original photos. For a new
portrait, put the original into `Images/` and run

```
python3 tools/make_photos.py member Images/NewPerson.JPG newperson 50
```

The last number is the horizontal position of the person in the original
(0 = left edge, 100 = right edge). This writes a 270 px and a 540 px wide
portrait into `assets/img/members/`; enter them as `photo` and `photo_large`.
For a CV, put the PDF into `assets/files/` and set `cv` to
`assets/files/<name>.pdf`.

### News

Add a new entry at the top of `main.news.items`. `date` is `YYYY-MM` or
`YYYY-MM-DD`; `text` is a list of paragraphs; the optional `list` holds one row
per presentation (`who`, `kind`, `title`, `note`, optional `badge`). Pictures
are prepared with

```
python3 tools/make_photos.py picture Images/Photo.jpeg news/some-name
```

which writes `assets/img/news/some-name-640.jpg` and `-1280.jpg` for `image`
and `image_large`.

### Talks and posters

One entry per presentation in `talks.items`, with the `member` id of the
presenter and an optional `kind` (Talk, Contributed talk, Invited talk, Poster).

To offer the slides, add `"slides"` to the talk: either the web address of the
PDF (for example the attachment on an Indico page) or a PDF that you placed in
`assets/files/`, written as `assets/files/MyTalk.pdf`. The entry then shows a
"Slides (PDF)" link. A talk without `link` uses the slides as the target of its
title.

### Publications

```json
{ "id": 3121047, "year": 2026, "title": "…", "authors": "S. Ha, A. Rothkopf",
  "journal": "Phys. Rev. D 113 (2026) 124050", "arxiv": "2602.15469", "doi": "…",
  "type": "article", "members": ["ha", "rothkopf"], "topics": ["ivp"] }
```

`id` is the INSPIRE record number, `type` is `article`, `proceedings` or
`volume`, and `topics` uses the ids defined in `research.topics`.

## Publishing

Upload the folder to any web server (everything except `Images/`, `tools/` and
this file is needed). The live site reads `data/content.json` directly, so
after an edit only that file has to be uploaded again.
