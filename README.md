# Occupational Heat & Economic Exposure in Italy

**Interactive research companion to *Managing Occupational Heat Across Italian Local Economies***

[![Live dashboard](https://img.shields.io/badge/live-dashboard-13233a?style=flat-square)](https://heat-stress-italy-dashboard.vercel.app)
![Version](https://img.shields.io/badge/version-2.1.0-f97316?style=flat-square)
![Climate](https://img.shields.io/badge/climate-EURO--CORDEX%20bias--corrected%20RCP8.5-c2410c?style=flat-square)
![Coverage](https://img.shields.io/badge/coverage-103%20provinces%20%C2%B7%20821%20ATECO5-0f766e?style=flat-square)

> Simeone, F. (2026). *Managing Occupational Heat Across Italian Local Economies: Economic Exposure and Adaptation Potential*. Chapter 7 of the doctoral thesis, revised November 2026.

**Created and maintained by Filippo Simeone.**

**Live research explorer:** https://heat-stress-italy-dashboard.vercel.app

[![Dashboard overview](docs/dashboard-overview.png)](https://heat-stress-italy-dashboard.vercel.app)

## Executive summary

Rising heat lowers how much work people can safely do, especially in outdoor and physically demanding jobs. This project translates climate projections into **economic exposure**: how much value added and how many annual-equivalent workers are at risk, where in Italy, in which activities, and how much adaptation can offset.

The pipeline runs from climate hazard to economic incidence:

**EURO-CORDEX climate chains → bias correction (QDM, ERA5-Land) → WBGT heat stress → workability over working hours → indoor/outdoor exposure → value added and workers → adaptation scenarios**

Headline results for the far-future period (P4, 2076–2099, no adaptation, ten-chain ensemble mean, corrected central specification):

| Indicator | Value | Uncorrected daily construct (v1.x) |
|---|---|---|
| Value-added exposure | **€13.41 bn** per year (P05–P95 across chains: €9.27–18.99 bn) | €28.65 bn |
| Value-added loss intensity | **0.82%** of baseline value added | 1.75% |
| Annual-equivalent workers lost | **201,649** | 407,877 |
| Worker-loss intensity | **1.11%** | 2.24% |
| Disagreement across climate chains in P1 (coefficient of variation) | **0.09** | 0.96 |

- **Who is hit:** agriculture (6.8% of its value added) and construction (4.2%) have the highest loss intensity; construction is the largest contributor to the national total (26%).
- **Adaptation:** in the adaptation module (computed on the uncorrected construct and read as relative potential), the combined package avoids 28.3% of P4 value-added exposure at 50% uptake and 41.5% at 75%. On the corrected estimate, indoor heat-mitigating technologies (−20–30%) cut P4 loss by only 6–9%, because 69% of the loss occurs outdoors.

Monetary and employment outcomes use the fixed 2018–2023 economic baseline. They are first-order accounting exposures, not GDP forecasts.

## What changed in version 2.0

Version 2.0 aligns the dashboard with the revised thesis chapter.

1. **Bias correction.** Daily CORDEX WBGT is corrected against ERA5-Land 2018–2023 on the same grid cell with additive quantile delta mapping (Cannon et al., 2015). All ten chains were too cool in summer, by +0.3 to +2.7 °C.
2. **Data-quality fix.** In the three CLMcom-CCLM chains the surface-pressure field was stored with reversed byte order, which produced random humidity. The field is recovered by swapping the bytes.
3. **Working-hour exposure.** Losses are evaluated over working hours (08–12 and 13–17) instead of applying the daily maximum to the whole shift.
4. **What did not change:** economic baseline, damage functions, outdoor shares and the province × ATECO5 structure.

Scope of the update:
- **Recomputed on the corrected specification:** the explorer, sector profile, uncertainty and robustness views, Scenario Lab and Explore & compare.
- **Climate hazard view:** as in the thesis (Figure 7.1), the threshold diagnostics use the daily construct before bias adjustment; the page states that bias-adjusted exceedances are higher (P4 at 27 °C: about +51 days instead of +30.9).
- **Adaptation explorer:** it stays on the uncorrected construct, as in the thesis, and the interface says so.

The rebuild is scripted in `tools/build_corrected_spec.py`.

## What changed in version 2.1

Version 2.1 brings the dashboard to the depth of the revised Chapter 7, *Managing Occupational Heat Across Italian Local Economies: Economic Exposure and Adaptation Potential*. The new material:

| View | What it shows | Key thesis result |
|---|---|---|
| **Model corrections** (new) | Effect of each correction on the national estimate, losses by climate chain, summer WBGT bias by chain, working-hour factor by WBGT bin | Corrections halve the P4 estimate (€28.65 → €13.41 bn) and cut the P1 coefficient of variation across chains from 0.96 to 0.09 |
| **Uncertainty & robustness** | Bayesian calibration of the damage function on the 2018–2023 panel (κ), calibrated projection, variance decomposition over time, finite design, baseline and ensemble-weight sensitivities | Calibrated P4 loss €13.42 bn (90%: 3.77–27.27); damage-function calibration (40%) and working-hour exposure (37%) dominate P4 variance, the climate chain explains 12% |
| **Emergence & incidence** (new) | Year of emergence by province, loss and income by income quintile, climate vs economic-structure (Shapley) decomposition | Median emergence 2043, all provinces by 2050; poorest quintile bears 27% of the loss with 19% of workers (concentration index −0.15) |
| **Adaptation explorer** | Indoor heat-mitigating technologies (−20–30%, Caggese et al. 2025) on the corrected estimate | Only 6–9% of P4 loss avoided, because 69% of it occurs outdoors |
| **National sector profile** | Concentration of loss across the 821 ATECO5 activities | 16 activities generate half of non-agricultural P4 loss |

The data are built by `tools/build_thesis_extras.py` into `thesis_ch7.json` from the thesis re-run tables. Nothing is re-estimated in the browser except the κ density curves, which are re-drawn from the archived panel estimate and checked against the archived posterior means.

## Methods and skills demonstrated

- **Climate risk modelling:** multi-model EURO-CORDEX ensemble, quantile-delta-mapping bias correction against ERA5-Land, data-quality checks on raw model output, WBGT heat-stress metrics, P1–P4 scenario periods.
- **Exposure and impact translation:** ISO-style workability functions, metabolic work-intensity classes, activity-specific outdoor shares.
- **Granular economic data:** 274,568 province × ATECO5 × period rows built on the ASIA business register, plus agriculture by province.
- **Uncertainty and robustness:** model-chain dispersion (P05–P95), alternative damage functions (NIOSH, Hothaps) and exposure assumptions, Bayesian calibration of the damage function and a Hawkins–Sutton variance decomposition over time.
- **Distributional analysis:** concentration index of losses against provincial income, time of emergence and Shapley decomposition of climate vs economic structure.
- **Scenario analysis:** shade, space cooling, exoskeleton and combined adaptation at different uptake levels.
- **Reproducibility and validation:** deterministic payload build and an exact row-by-row source-to-payload check (`tools/`).
- **Communication:** a bilingual interactive dashboard for researchers and policy users.

## Tech stack

| Layer | Tools |
|---|---|
| Analysis and data preparation | Python (pandas) |
| Interactive dashboard | Vanilla JavaScript, Plotly.js 2.35, Papa Parse 5.4 |
| Deployment | Vercel (static site, pinned vendor libraries) |
| Legacy prototype | Streamlit (`streamlit_app.py`, `app.py`) |

## Run locally

The dashboard is a static site, so no build step is needed:

```bash
git clone https://github.com/simeonefilippo98-sys/heat-stress-italy-dashboard.git
cd heat-stress-italy-dashboard
python -m http.server 8000
# open http://localhost:8000
```

To check that the browser payload reproduces every validated source row:

```bash
python tools/verify_compact_payload.py
```

To rebuild the data from the thesis re-run outputs (corrected central specification):

```bash
python tools/build_corrected_spec.py \n  --detailed <re-run>/detailed_sector/detailed_MAIN_ISO_MAIN_EXPOSURE_mean_2018_2023.csv.gz \n  --national <re-run>/ensemble/ensemble_national_economic_losses.csv
python tools/build_compact_payload.py
python tools/verify_compact_payload.py
```

## Repository structure

| Path | Content |
|---|---|
| `index.html`, `styles.css`, `theme.css` | Page shell and visual theme |
| `web_app.js`, `dashboard_v2.js` and other `*.js` modules | Dashboard views (overview, explorer, adaptation, uncertainty, Scenario Lab, methods) |
| `ATECO5_province_P1_P4_micro_results_part*.csv.gz` | Validated province × ATECO5 microdata (source of record) |
| `micro_compact_v1.json.gz` | Compressed browser payload built from the source archives |
| `robustness.json`, `province_intervals.json` | Corrected national robustness outputs and provincial P05–P95 ranges |
| `thesis_ch7.json`, `thesis_ch7.js` | Revised Chapter 7 analyses (corrections, calibration, uncertainty over time, emergence, incidence, decomposition) |
| `ensemble_*_adaptation*.csv` | Adaptation module outputs (uncorrected construct, relative potential) |
| `economic_geography_103_simplified.geojson` | Boundaries of the 103 harmonised territorial units |
| `tools/` | Corrected-specification rebuild, payload build and verification scripts |
| `vendor/` | Pinned third-party libraries |

## Role in *Managing Occupational Heat Across Italian Local Economies*

This dashboard is not an ancillary illustration added after the analysis. It is the principal interactive dissemination and audit layer for *Managing Occupational Heat Across Italian Local Economies: Economic Exposure and Adaptation Potential*. It exposes the same validated outputs used by the manuscript and its Supplementary Information, allowing readers to move from the national climate projections to territorial units, economic branches and observed five-digit ATECO activities without introducing new damage functions or interpolated model states.

The research companion supports interactive exploration of:

- P1-P4 occupational heat projections and WBGT threshold-day diagnostics;
- 103 harmonised Italian economic provinces;
- 821 five-digit ATECO activities actually observed in the ASIA-based non-agricultural analytical panel;
- agriculture, forestry and fishing as a separate aggregate branch rather than an artificial five-digit activity;
- clerical/cognitive, light, moderate and heavy work-intensity classes;
- activity-specific mixed indoor/outdoor exposure;
- annual-equivalent workers lost and direct value-added exposure;
- branch and detailed-activity incidence;
- climate-model-chain uncertainty and methodological robustness;
- stylised shade, space-cooling, exoskeleton and combined adaptation scenarios;
- observed 2018-2023 workforce composition and the CEDEFOP-based 2035 composition-only sensitivity;
- province research profiles, linked chart navigation, multi-entity comparison and validated A/B scenario analysis.

Version 1.1 adds a national **At a glance** entry point, P1–P4 headline indicators, a direct map-to-province research-profile workflow, Italian/English summary navigation, shareable URL state, full-screen map controls, a persistent interpretation warning and an explicit version/reproducibility panel. Version 1.1.1 also defers the overview map until its panel is visible and adds an adaptation catalogue that distinguishes the four modelled scenarios from policy-relevant candidate measures that are not separately parameterised. All choropleths are therefore sized from a visible container rather than initialised inside hidden tabs.

Version 1.2 improves delivery reliability without changing the scientific model or its outputs. The browser now downloads one codebook-compressed microdata payload (about 18 MB instead of two archives totalling about 36 MB), reconstructs the same 274,568 analytical rows locally, loads Plotly and Papa Parse from repository-pinned copies, retries transient requests and provides an explicit recovery action if loading fails. A deterministic build script in `tools/build_compact_payload.py` regenerates the transport payload from the two validated source archives. Version 1.3 adds deterministic module loading, removes duplicate chart redraws, corrects mobile Plotly resizing, introduces an accessible mobile view selector and ARIA tab navigation, and makes the exact 274,568-row source-to-payload validation visible in the interface.

Version 1.4 is a presentation-only update: a new visual theme (`theme.css`, Inter typeface, heat-scale accents, segmented navigation and refined KPI tiles), a shared Plotly typeface (`plot_theme.js`) and horizontal map colour bars on phones. Data, model outputs and validation are unchanged. Version 2.0 replaces the model outputs with the corrected central specification of the revised thesis (see *What changed in version 2.0* above).

Equivalent workers lost represent annual-equivalent productive capacity, not predicted layoffs. Value-added losses are first-order accounting exposures, not causal GDP, welfare or general-equilibrium forecasts.

## Economic and activity coverage

The detailed selector contains **821 observed ATECO5 activities in the ASIA-based non-agricultural panel**. This is not the complete universe of official ATECO categories. Agriculture is incorporated separately as branch A because the project data architecture does not contain a conceptually comparable public province-by-ATECO5 source combining both employment and allocable value added at the required resolution. The dashboard therefore follows the same conservative rule as *Managing Occupational Heat Across Italian Local Economies*: preserve detailed activity information where it is observed and do not manufacture unsupported agricultural ATECO5 allocations.

## Scientific provenance

The live **Methods & citations** view distinguishes three types of model ingredients:

- **Literature-derived relationships**, such as the Stull wet-bulb approximation and the Pilcher clerical performance mapping;
- **Literature-informed implementations**, including the main ISO-style workability architecture and the NIOSH/Hothaps sensitivity functions;
- **Study-specific choices**, including the simplified direct-sun proxy, activity-level outdoor shares, mixed-exposure accounting, annual-equivalent economic translation and stylised adaptation uptake.

The main references include Stull (2011), Pilcher, Nadler & Busch (2002), NIOSH (2016), ISO 7243:2017 and Szewczyk, Mongelli & Ciscar (2021). The manuscript and Supplementary Information provide the complete climate-model, economic-data and occupational-health bibliography.

## Linked scientific interactions

The visualisations are designed as research controls rather than static graphics. The P1-P4 trajectory can change the active climate period; the uncertainty trajectory can update the robustness period; methodological alternatives open an inspector with ensemble mean and P05-P95; province profiles link directly to the climate, workforce and scenario views; and Scenario Lab compares two archived model states side by side.

These interactions reuse validated outputs only. They do not estimate uncomputed combinations.

## Scenario Lab and performance

Scenario Lab uses a lazy architecture. Only a small launcher is loaded with the main dashboard; the comparison module is fetched on first use and builds cached compact indices. Province-by-activity decompositions remain in Explore & Compare so the scenario module does not repeatedly scan the full province-ATECO5 microdata.

Alternative NIOSH, Hothaps and low/high outdoor-share sensitivities are restricted to the resolution at which those robustness outputs are archived. The interface therefore favours methodological fidelity over unconstrained what-if simulation.

## Reproducibility and version of record

For journal submission, the live dashboard should be cited together with a frozen release of this repository and the machine-readable data required to reproduce its views. The planned archived citation is:

> Simeone, F. (2026). *Managing Occupational Heat Across Italian Local Economies: interactive research companion*. Version 2.1.0. Zenodo. DOI to be assigned.

The archived release will constitute the version of record; the Vercel deployment will remain the interactive endpoint.

## Relationship to *Recognising Hidden Occupational Heat Impacts in Territorial Adaptation Assessment*

The companion chapter (Chapter 8 of the thesis), *Recognising Hidden Occupational Heat Impacts in Territorial Adaptation Assessment: Evidence from Italy*, uses the provincial occupational-heat burden estimated here as an input, together with independent indicators of social vulnerability and adaptive capacity. It has its own design (HOCV, OHJPI, spatial cross-validation, multiverse analysis, conformal intervals, Monte Carlo random weighting and targeting efficiency) and is deliberately excluded from this dashboard.
