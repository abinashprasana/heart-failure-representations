# Data Disclosure

This repository is a public portfolio case study derived from an MSc dissertation that used
**MIMIC-IV v3.1**, a credentialed critical-care EHR dataset made available by PhysioNet under a
**Data Use Agreement (DUA)**.

## What is and isn't in this repo

- **No raw or derived MIMIC-IV data is present anywhere in this repository.** No patient
  records, no per-patient feature tables, no cohort files, no real `subject_id`/`hadm_id`
  values.
- The **Live Demo** app trains and runs on **synthetic data only**. The synthetic generator
  (`app/lib/synthetic_patient.py`) creates randomly sampled patients matching the *shape* of the
  real study's feature schema (drug-group counts, ICD-root flags, lab statistics) using
  hand-picked, clinically-plausible-direction distributions — none of these values are fitted
  to, derived from, or in any way calculated from the real MIMIC-IV patient population.
- The **Results** page displays real, already-produced outputs from the original study —
  aggregate metric tables and figures (ROC/PR curves, confusion matrices, SHAP importance
  charts) computed across full model populations, not per-patient data. These are static images
  and summary CSVs; nothing on that page is computed at request time, and none of it can be
  reproduced from this repository since the underlying restricted dataset is not included here.
- The **`pipeline_source/`** folder contains the actual original scripts and notebooks used to
  build the cohort, engineer features, train every model, and construct the Neo4j graph in the
  real study. This is genuine source code, included for transparency about the methodology, but
  it **cannot be run from this repository** — it reads MIMIC-IV's raw, credentialed files, which
  are not (and cannot legally be) included here. Two redactions were made to this code before
  publishing, each documented inline in the affected file: (1) the Neo4j connection scripts
  (`08_neo4j_graph_creation.py`, `10_native_gds_methods.py`) originally hardcoded a plaintext
  local database password; that value has been removed and replaced with an environment-variable
  read. (2) `10_native_gds_methods.py` originally hardcoded one real patient's `subject_id` to
  generate a demonstration "patient journey" figure; that ID has been replaced with a placeholder,
  and the resulting figure was excluded from `static_results/` for the same reason — it displayed
  real per-patient diagnoses and medications, which this repository does not publish under any
  circumstance.

## Why this matters

Redistributing data derived from a DUA-governed dataset — even de-identified derived
statistics tied to real patients — would violate the terms researchers agree to when accessing
MIMIC-IV. This repository is built to make that separation clear and enforced structurally: the
only "live" computation in this app never touches real data, and the only real-data outputs are
pre-computed, aggregate, and immutable.

## Not a clinical tool

Nothing in this repository or its deployed app is validated for clinical use, has undergone any
regulatory review, or should be used to inform any real healthcare decision about any real
person. It exists solely to illustrate the methodology and findings of an academic research
project.
