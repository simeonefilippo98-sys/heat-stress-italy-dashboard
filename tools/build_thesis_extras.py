#!/usr/bin/env python3
"""Build thesis_ch7.json: the revised Chapter 7 analyses shown in the dashboard (v2.1).

Every number is copied from the thesis re-run tables (no new estimation), except the
prior / likelihood / posterior curves of the calibration parameter kappa, which are
re-drawn on a grid from the archived panel estimate and checked against the archived
posterior summaries.

Inputs:
  --recalc   folder of the Chapter 7 re-run (c7_*.csv, c78_*.csv, era5_fattore_orario.csv)
  --shapley  TableS_climate_structure_shapley_decomposition_103_provinces.csv
             (computed on the uncorrected daily construct, as stated in the thesis)
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
P = ["P1_BASELINE_2006_2025", "P2_NEAR_2026_2050", "P3_MID_2051_2075", "P4_COMMON_2076_2099"]
VARIANTS = [
    ("originale_tesi", "Daily construct as distributed (v1.x)"),
    ("grezzo", "Pressure field corrected, no bias adjustment"),
    ("bc_qdm", "Bias-adjusted (QDM), daily construct"),
    ("bc_qdm_orario", "Bias-adjusted (QDM), working hours (main)"),
]
PRIORS = {"letteratura N(1;0,5)": "Literature N(1, 0.5²)", "debole N(1;1)": "Weak N(1, 1²)", "piatto (kappa>=0)": "Flat (κ ≥ 0)"}
SOURCES = {
    "calibrazione empirica (kappa)": "Damage-function calibration (κ)",
    "esposizione oraria": "Working-hour exposure",
    "catena climatica": "Climate chain",
    "funzione di danno": "Damage-function family",
    "interazioni": "Interactions",
    "quota outdoor": "Outdoor-share mapping",
    "variabilita interna": "Internal variability",
}
INTENSITY = {"heavy_physical": "Heavy physical", "moderate_physical": "Moderate physical",
             "light_physical": "Light physical", "clerical": "Clerical (Pilcher)"}


def r(x, d=4):
    return None if x is None or (isinstance(x, float) and not np.isfinite(x)) else round(float(x), d)


def chain_label(run: str) -> str:
    s = run.split("_", 1)[1] if "_" in run else run
    for a, b in (("MPI_M_MPI_ESM_LR", "MPI-ESM-LR"), ("MOHC_HadGEM2_ES", "HadGEM2-ES"), ("IPSL_CM5A_MR", "IPSL-CM5A-MR"),
                 ("ICHEC_EC_EARTH", "EC-EARTH"), ("CNRM_CERFACS_CM5", "CNRM-CM5"), ("SMHI_RCA4", "RCA4"),
                 ("KNMI_RACMO22E", "RACMO22E"), ("DMI_HIRHAM5", "HIRHAM5"), ("CLMcom_CLM_CCLM4_8_17", "CCLM4-8-17")):
        s = s.replace(a, b)
    return s.replace("_", " / ")


def short_chain(gcm: str, rcm: str) -> str:
    g = gcm.split("-", 1)[1] if gcm.startswith(("MPI-M-", "MOHC-", "IPSL-", "ICHEC-", "CNRM-CERFACS-")) else gcm
    g = g.replace("CERFACS-", "").replace("M-MPI", "MPI")
    return f"{g} / {rcm.split('-', 1)[1] if '-' in rcm else rcm}"


def kappa_curves(panel: pd.DataFrame, calib: pd.DataFrame) -> dict:
    grid = np.linspace(0, 3, 601)
    out = {}
    for version in ("costrutto", "orario"):
        row = panel[panel.versione == version].iloc[0]
        prior = np.exp(-0.5 * ((grid - 1) / 0.5) ** 2)
        like = np.exp(-0.5 * ((grid - row.kappa_hat) / row.kappa_se) ** 2)
        post = prior * like
        dx = grid[1] - grid[0]
        prior, like, post = (v / (v.sum() * dx) for v in (prior, like, post))
        mean = float((grid * post).sum() * dx)
        archived = calib[(calib.versione == version) & (calib.prior == "letteratura N(1;0,5)")].iloc[0].kappa_media
        assert abs(mean - archived) < 0.02, (version, mean, archived)
        step = 5
        out[version] = {"k": [r(x, 3) for x in grid[::step]], "prior": [r(x) for x in prior[::step]],
                        "likelihood": [r(x) for x in like[::step]], "posterior": [r(x) for x in post[::step]]}
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--recalc", type=Path, required=True)
    ap.add_argument("--shapley", type=Path, required=True)
    a = ap.parse_args()
    R = a.recalc
    nat = pd.read_csv(R / "c7_nazionale_varianti.csv")
    corrections = []
    for key, label in VARIANTS:
        x = nat[nat.variante == key].set_index("period_id")
        corrections.append({"key": key, "label": label,
                            "va_bn": [r(x.loc[p, "VA_mld"], 3) for p in P],
                            "va_pct": [r(x.loc[p, "VA_quota_pct"], 3) for p in P],
                            "workers": [r(x.loc[p, "lavoratori"], 0) for p in P],
                            "cv_p1": r(x.loc[P[0], "lav_cv"] + 1e-9, 2)})

    runs = pd.read_csv(R / "c7_per_run.csv")
    per_run = []
    for key in ("originale_tesi", "grezzo", "bc_qdm", "bc_qdm_orario"):
        for row in runs[runs.variante == key].itertuples():
            per_run.append({"variant": key, "chain": short_chain(row.gcm, row.rcm),
                            "P1": r(row.P1_BASELINE_2006_2025, 0), "P4": r(row.P4_COMMON_2076_2099, 0)})

    bias = pd.read_csv(R / "c7_bias_run.csv")
    bias = [{"chain": chain_label(x.run), "bias_c": r(x.bias_WBGT_estivo_ERA5_meno_modello, 2)}
            for x in bias.sort_values("bias_WBGT_estivo_ERA5_meno_modello").itertuples()]

    fh = pd.read_csv(R / "era5_fattore_orario.csv")
    hourly = []
    for intensity, label in INTENSITY.items():
        metric = f"loss_{intensity}_Pilcher_step_od" if intensity == "clerical" else f"loss_{intensity}_ISO_od"
        x = fh[(fh.metric_name == metric) & (fh.n >= 500) & (fh.costrutto > 1e-6) & np.isfinite(fh.wbgt_low)]
        hourly.append({"label": label + (" · direct sun" if intensity != "clerical" else ""),
                       "wbgt": [r(v, 1) + 0.25 for v in x.wbgt_low], "ratio": [r(v, 3) for v in x.orario / x.costrutto]})

    decomp = pd.read_csv(R / "c7_decomposizione_varianza.csv")
    finite = {k: {f: r(v, 3) for f, v in decomp[decomp.variante == k].set_index("fattore").quota_varianza.items()}
              for k in ("originale_tesi", "bc_qdm_orario")}
    fam = pd.read_csv(R / "c7_pesi_famiglia.csv")
    fam = fam[fam.variante == "bc_qdm_orario"].set_index("period_id")
    family = {p: {"equal_runs": r(fam.loc[p, "pesi_uguali"], 0), "equal_gcm": r(fam.loc[p, "pesi_gcm"], 0),
                  "equal_rcm": r(fam.loc[p, "pesi_rcm"], 0)} for p in (P[0], P[3])}

    tv = pd.read_csv(R / "c7_incertezza_tempo.csv")
    variance_time = {SOURCES[s]: [r(tv[(tv.period_id == p) & (tv.fonte == s)].quota.sum(), 4) for p in P] for s in SOURCES}

    panel = pd.read_csv(R / "c7_panel_validazione.csv")
    calib = pd.read_csv(R / "c7_calibrazione_kappa.csv")
    proj = pd.read_csv(R / "c7_proiezione_posteriore.csv")
    kappa = {
        "panel": [{"version": x.versione, "label": {"orig": "Thesis regressor (hourly max WBGT)", "costrutto": "Projection construct",
                                                     "orario": "Working hours"}[x.versione],
                   "beta": r(x.beta, 5), "se": r(x.se, 5), "kappa_hat": r(x.kappa_hat, 2), "kappa_se": r(x.kappa_se, 2),
                   "p_iso": r(x.p_beta_uguale_meno001, 2), "p_zero": r(x.p_beta_zero, 2), "mde_ratio": r(x.MDE_su_atteso, 1)}
                  for x in panel.itertuples()],
        "posterior": [{"version": x.versione, "prior": PRIORS[x.prior], "mean": r(x.kappa_media, 2), "p05": r(x.kappa_p05, 2),
                       "p95": r(x.kappa_p95, 2), "sd_ratio": r(x.rapporto_sd_post_prior, 2)} for x in calib.itertuples()],
        "projection": [{"version": x.versione, "prior": PRIORS[x.prior], "median_bn": r(x.VA_P4_mld_mediana, 2),
                        "p05_bn": r(x.p05, 2), "p95_bn": r(x.p95, 2)} for x in proj.itertuples()],
        "curves": kappa_curves(panel, calib),
    }

    em = pd.read_csv(R / "c7_emersione_province.csv", dtype={"REF_AREA": str})
    emergence = [{"r": x.REF_AREA, "pn": x.province_name, "median": r(x.mediana, 1), "p10": r(x.p10, 1), "p90": r(x.p90, 1),
                  "chains": int(x.catene_emerse)} for x in em.itertuples()]

    q = pd.read_csv(R / "c78_incidenza_quintili.csv")
    ci = pd.read_csv(R / "c78_incidenza.csv")
    incidence = {"quintiles": {p: [{"q": int(x.q) + 1, "loss_share": r(x.quota_carico, 4), "worker_share": r(x.quota_addetti, 4),
                                    "loss_income_pct": r(x.perdita_su_reddito_pct, 3)} for x in q[q.period_id == p].itertuples()]
                               for p in (P[0], P[3])},
                 "ci": {x.period_id: {"ci": r(x.CI, 3), "min": r(x.CI_min, 3), "max": r(x.CI_max, 3), "spearman": r(x.spearman, 3)}
                        for x in ci.itertuples()}}

    ad = pd.read_csv(R / "c7_adattamento.csv")
    labels = {"nessun adattamento": "No adaptation", "tecnologie al chiuso -20%": "Indoor technologies −20%",
              "limite superiore -20%": "Upper bound −20% (all losses)", "tecnologie al chiuso -30%": "Indoor technologies −30%",
              "limite superiore -30%": "Upper bound −30% (all losses)"}
    tech = {"indoor_share": r(ad.quota_chiuso.iloc[0], 3),
            "rows": [{"label": labels[x.scenario], "median_bn": r(x.P4_mld_mediana, 2), "p05_bn": r(x.P4_mld_p05, 2),
                      "p95_bn": r(x.P4_mld_p95, 2)} for x in ad.itertuples()]}

    sh = pd.read_csv(a.shapley, dtype={"REF_AREA": str})
    shapley = {"benchmark_pct": r(sh.benchmark_pct.iloc[0], 3),
               "rows": [{"r": x.REF_AREA, "pn": x.province_name, "actual_pct": r(x.actual_pct, 3), "climate_pp": r(x.climate_pp, 3),
                         "structure_pp": r(x.structure_pp, 3)} for x in sh.itertuples()]}
    assert all(abs(x["climate_pp"] + x["structure_pp"] - (x["actual_pct"] - shapley["benchmark_pct"])) < 1e-2 for x in shapley["rows"])

    out = {"version": "2.1.0", "periods": P, "corrections": corrections, "per_run": per_run, "bias": bias, "hourly_ratio": hourly,
           "finite_design": finite, "family_weights": family, "variance_over_time": variance_time, "kappa": kappa,
           "emergence": emergence, "incidence": incidence, "adaptation_technology": tech, "shapley": shapley}
    (ROOT / "thesis_ch7.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"bytes": (ROOT / "thesis_ch7.json").stat().st_size, "emergence": len(emergence), "shapley": len(shapley["rows"]),
                      "corrections_P4": [c["va_bn"][3] for c in corrections]}, indent=1))


if __name__ == "__main__":
    main()
