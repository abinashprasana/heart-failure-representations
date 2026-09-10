# GitHub push blueprint

This is a self-contained execution plan for pushing this repository to GitHub for the first
time. It assumes zero prior context: read it in full before running anything. It was written by
a different AI session that reorganized the repository into its current structure; you are
picking up from that point to do the actual `git init` through `git push`.

**Repository:** https://github.com/abinashprasana/heart-failure-representations.git
**Local path:** `D:\VS Code\Project\hf-prediction-showcase`
**Owner:** abinashprasana

---

## 1. What this repository is, in one paragraph

A research case study comparing three ways of representing a patient (an aggregated feature
vector, an ordered admission sequence, and a similarity graph) for heart failure risk
stratification on MIMIC-IV v3.1. It ships as a static Next.js site (`site/`) with an XGBoost
model that runs in the browser on synthetic patients. The real research pipeline that produced
the underlying results lives in `pipeline_source/` but cannot run here, because it needs
credentialed MIMIC-IV access this repository does not and must not contain.

---

## 2. Non-negotiable constraints — read before touching git

These are not style preferences. Violating any of them is a data-protection or credential leak,
not a mistake to fix later.

1. **No MIMIC-IV patient data, in any form, anywhere in this repository.** MIMIC-IV is governed
   by a PhysioNet Data Use Agreement. No raw file, no derived per-patient CSV, no cohort file, no
   real `subject_id` or `hadm_id` value may be committed. This includes inside notebook cell
   outputs, inside code comments, inside commit messages, and inside git history generally
   (meaning: if something restricted is ever committed, the fix is to rewrite history before
   pushing, not to delete it in a later commit).
2. **No credentials.** No database password, no API key, no `.env` file with real values. Grep
   for `NEO4J_PASSWORD`, `abcd1234`, and `bolt://` before every commit that touches
   `pipeline_source/` (see step 6).
3. **No real patient identifiers.** Specifically: the string `17517983` must never appear
   anywhere in this repository. It was a real patient's `subject_id` used in an earlier draft of
   one file and has already been redacted; confirm it stays redacted.
4. **The `.venv/` Python virtual environment must never be committed.** It is large, it is
   machine-specific, and it is already listed in `.gitignore`.
5. **`site/node_modules/`, `site/.next/`, and `site/out/` must never be committed.** These are
   generated. They are already listed in `.gitignore`.

If anything in your own working session finds a violation of points 1 through 3 that this
blueprint's checklist (step 6) does not already cover, stop and do not push. Report it instead of
working around it.

---

## 3. Repository layout (already reorganized, do not restructure further)

```
hf-prediction-showcase/
├── README.md                     project overview, results, methodology
├── DATA_DISCLOSURE.md            the full DUA and synthetic-data statement
├── LICENSE                       MIT, code only (does not cover any data)
├── GITHUB_PUSH_BLUEPRINT.md      this file — delete it from the repo after the push, see step 8
├── .gitignore                    already configured, do not remove entries
├── requirements.txt              serving dependencies for scripts/export_for_web.py
├── requirements-dev.txt          adds imbalanced-learn for the offline training step
│
├── site/                         the live Next.js 16 static site (deploy target)
│   ├── app/                      pages, components, lib
│   ├── public/data/              exported model JSON, synthetic patients, result tables
│   ├── scripts/                  local preview and data-verification tooling
│   └── package.json
│
├── scripts/
│   └── export_for_web.py         builds site/public/data/, verified against real XGBoost
│
├── pipeline_source/               the real research pipeline (01 to 10 + two notebooks)
│                                  cannot run without credentialed MIMIC-IV access
├── static_results/                aggregate, non-patient-level figures and CSVs
├── docs/                          methodology writeup and UI verification log
│
└── legacy/streamlit-prototype/   an earlier, retired Streamlit version of the demo
    ├── app/                       the Streamlit app itself
    ├── .streamlit/                its config (config.toml only, no secrets file present)
    └── generate_synthetic_dataset.py   its own data generator, superseded by scripts/export_for_web.py
```

This layout is final. Do not move, rename, or flatten anything as part of the push. If something
here looks wrong, ask rather than restructure.

---

## 4. Pre-flight checks (run all of these before `git init`)

Run every command below from the repository root (`D:\VS Code\Project\hf-prediction-showcase`).
All are read-only until step 5.

### 4.1 Confirm no `.git` directory already exists

```bash
ls -la .git 2>/dev/null && echo "STOP: a .git directory already exists here" || echo "clean, safe to init"
```

If it says a `.git` directory already exists, stop and report that instead of proceeding — it
means either this has already been initialized or something unexpected is present.

### 4.2 Confirm the site still builds

```bash
cd site
npm install
npm run typecheck
npm run verify:data
npm run build
cd ..
```

All four must succeed with no errors. `verify:data` specifically re-checks the browser model's
predictions against the saved reference values and re-checks every displayed research number
against the typed tables in `site/app/lib/research.ts`. Do not proceed past a failure here.

### 4.3 The security grep — this is the most important check in this document

```bash
grep -rniE "abcd1234|17517983|NEO4J_PASSWORD *= *[\"'][^\"']" . \
  --exclude-dir=node_modules --exclude-dir=.venv --exclude-dir=.next \
  --exclude=GITHUB_PUSH_BLUEPRINT.md
```

The `--exclude=GITHUB_PUSH_BLUEPRINT.md` is deliberate: this document names the forbidden
strings in plain text as instructions, which would otherwise make the grep match itself. That is
expected and not a real finding — do not investigate a match inside this file, and do not remove
the exclude flag.

Expected output on everything else: **nothing**. If this command prints any match outside this
file, stop immediately and do not proceed to `git init`. Report the exact file and line back
rather than editing it yourself.

```bash
find . -not -path "*/node_modules/*" -not -path "*/.venv/*" -not -path "*/.next/*" \
  \( -iname "*cohort*.csv" -o -iname "*baseline_features*.csv" -o -iname "*gru_sequence*.csv" \)
```

Expected output: **nothing**. Any match means a DUA-restricted file is present and must not be
committed; stop and report it.

### 4.4 Confirm large/generated directories are excluded

```bash
du -sh .venv site/node_modules site/.next 2>/dev/null
```

These three directories are expected to be large (the venv and node_modules can each be several
hundred MB). Confirm all three are listed in `.gitignore` (they already are, in the current
`.gitignore` — just confirm, don't add duplicates).

---

## 5. Git initialization and first commit

Only proceed here once every check in step 4 has passed cleanly.

```bash
git init
git branch -M main
```

### 5.1 Stage everything and review before committing

```bash
git add -A
git status
```

Read the full output of `git status`. Specifically confirm:

- `.venv/`, `site/node_modules/`, `site/.next/`, `site/out/` do **not** appear in the staged list
- `legacy/streamlit-prototype/.streamlit/secrets.toml` does **not** appear (it should not exist
  at all per step 4.3, but confirm it is not staged if it somehow does)
- Every file under `pipeline_source/` and `static_results/` that is staged is source code or an
  aggregate figure/CSV, not a per-patient data file

If anything unexpected is staged, unstage it with `git reset <path>` and investigate before
continuing. Do not force through a `git status` you have not actually read.

### 5.2 Commit

```bash
git commit -m "$(cat <<'EOF'
Initial commit: heart failure representation comparison research site

Static Next.js case study comparing aggregated, sequential, and graph-based
patient representations for heart failure risk stratification on MIMIC-IV
v3.1, with an in-browser XGBoost model lab running on synthetic patients.
Includes the original research pipeline source (not runnable without
credentialed MIMIC-IV access), aggregate result figures, and an earlier
retired Streamlit prototype kept for reference.

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
```

---

## 6. Connect the remote and push

```bash
git remote add origin https://github.com/abinashprasana/heart-failure-representations.git
git remote -v
```

Confirm the remote URL printed matches exactly:
`https://github.com/abinashprasana/heart-failure-representations.git`

**Before pushing:** the GitHub repository at that URL must already exist and be empty (no
README, no license, no `.gitignore` created through GitHub's own UI — those would conflict with
this push). If it doesn't exist yet, create it first at github.com under the `abinashprasana`
account, as a public repository, with no initialization files selected.

```bash
git push -u origin main
```

If the push is rejected because the remote is non-empty (for example, GitHub auto-created a
README), stop and report that rather than force-pushing. Force-pushing to a repository you did
not just create yourself in this session is not something to decide on your own.

---

## 7. Post-push verification

After the push succeeds:

1. Open `https://github.com/abinashprasana/heart-failure-representations` in a browser and
   confirm the file tree matches section 3 of this document.
2. Spot-check that `legacy/streamlit-prototype/.streamlit/` shows only `config.toml`, not a
   `secrets.toml`.
3. Confirm `pipeline_source/` and `static_results/` are present and confirm, by spot-checking two
   or three files through the GitHub web UI, that nothing in them looks like real patient-level
   data (real names, a `subject_id` column with populated rows, etc.).
4. Confirm the repository is set to **Public** in GitHub's settings, if that was the intent.

---

## 8. Cleanup

Once the push is confirmed successful, remove this blueprint file from the repository (it is a
one-time execution document, not something that belongs in the published project):

```bash
git rm GITHUB_PUSH_BLUEPRINT.md
git commit -m "$(cat <<'EOF'
Remove the one-time push blueprint now that the initial push is complete

Co-Authored-By: Claude Sonnet 5 <noreply@anthropic.com>
EOF
)"
git push
```

---

## 9. If anything goes wrong

Do not improvise a fix for anything touching the constraints in section 2. If the security grep
in step 4.3 finds something, if `git status` shows an unexpected file, or if a push is rejected
for a reason you don't fully understand, stop and describe exactly what you found rather than
choosing a remediation yourself. A wrong guess here (force-pushing, deleting `.git` and
reinitializing, editing history) can be much harder to undo than the original problem.
