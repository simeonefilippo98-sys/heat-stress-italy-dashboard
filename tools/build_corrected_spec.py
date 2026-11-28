#!/usr/bin/env python3
"""Rebuild the dashboard source archives for the corrected central specification (v2.0).

Corrected specification (thesis, revised Chapter 7): CORDEX WBGT bias-corrected against
ERA5-Land 2018-2023 with additive quantile delta mapping, CCLM surface-pressure byte-order
error fixed, and losses evaluated over working hours ("bc_qdm_orario" variant of the
re-run of modules 40/42). Economic baseline, damage functions, exposure shares and the
province x ATECO5 structure are unchanged.

Inputs (outputs of the thesis re-run, module-42 layout):
  --detailed  detailed_MAIN_ISO_MAIN_EXPOSURE_mean_2018_2023.csv.gz
  --national  ensemble_national_economic_losses.csv

What it writes (in the repository root):
  * ATECO5_province_P1_P4_micro_results_part{1,2}.csv.gz: the same rows, row order and
    metadata as before; every loss column is recomputed from the corrected indoor/outdoor
    loss shares. Agriculture (branch A) is appended as one aggregate row per province and
    period, taken directly from the re-run instead of being reconciled in the browser.
    The combined-adaptation columns are left empty: the adaptation module was not re-run
    on the corrected construct (as stated in the thesis), so no adapted micro values exist.
  * robustness.json: national ensemble mean and P05-P95 for the main specification and the
    four methodological sensitivities, P1-P4, baseline mean 2018-2023.

Run tools/build_compact_payload.py and tools/verify_compact_payload.py afterwards.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
PARTS = [ROOT / f"ATECO5_province_P1_P4_micro_results_part{i}.csv.gz" for i in (1, 2)]
PERIODS = ["P1_BASELINE_2006_2025", "P2_NEAR_2026_2050", "P3_MID_2051_2075", "P4_COMMON_2076_2099"]
KEY = ["period_id", "REF_AREA", "sector_code"]
ADAPT_COLUMNS = [
    "loss_combined_adapt_50", "workers_lost_combined_adapt_50", "VA_loss_EUR_combined_adapt_50",
    "VA_avoided_EUR_combined_adapt_50", "VA_avoided_pct_combined_adapt_50",
    "loss_combined_adapt_75", "workers_lost_combined_adapt_75", "VA_loss_EUR_combined_adapt_75",
    "VA_avoided_EUR_combined_adapt_75", "VA_avoided_pct_combined_adapt_75",
]
AGRI_LABEL = "Agriculture, forestry and fishing"


def recompute(frame: pd.DataFrame, indoor: pd.Series, outdoor: pd.Series) -> pd.DataFrame:
    out = frame.copy()
    out["loss_indoor_only"] = indoor
    out["loss_outdoor_only"] = outdoor
    for suffix, share in (("low", "outdoor_share_low"), ("main", "outdoor_share_main"), ("high", "outdoor_share_high")):
        out[f"loss_mixed_{suffix}"] = (1 - out[share]) * indoor + out[share] * outdoor
    for kind in ("indoor_only", "outdoor_only", "mixed_main"):
        out[f"workers_lost_{kind}"] = out[f"loss_{kind}"] * out["addetti"]
    for kind in ("indoor_only", "outdoor_only", "mixed_low", "mixed_main", "mixed_high"):
        out[f"VA_loss_EUR_{kind}"] = out[f"loss_{kind}"] * out["VA_allocated_EUR"]
    for column in ADAPT_COLUMNS:
        out[column] = pd.NA
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--detailed", type=Path, required=True)
    parser.add_argument("--national", type=Path, required=True)
    args = parser.parse_args()

    dtypes = {"sector_code": str, "REF_AREA": str}
    old_parts = [pd.read_csv(p, dtype=dtypes, low_memory=False) for p in PARTS]
    columns = list(old_parts[0].columns)
    old = pd.concat(old_parts, ignore_index=True)
    old["sector_code"] = old["sector_code"].str.zfill(5)

    new = pd.read_csv(args.detailed, dtype=dtypes, low_memory=False)
    new = new[new["period_id"].isin(PERIODS)]
    assert set(new["baseline_id"]) == {"mean_2018_2023"} and set(new["scenario_id"]) == {"MAIN_ISO_MAIN_EXPOSURE"}

    ateco = new[new["sector_level"] == "ATECO5"].copy()
    ateco["sector_code"] = ateco["sector_code"].str.zfill(5)
    merged = old.merge(ateco[KEY + ["loss_indoor", "loss_outdoor", "outdoor_share_used", "combined_loss_share",
                                    "equivalent_workers_lost", "value_added_loss_EUR"]],
                       on=KEY, how="left", validate="one_to_one")
    assert merged["loss_indoor"].notna().all(), "corrected input is missing province x ATECO5 rows"
    assert len(merged) == len(old) and (merged[KEY].values == old[KEY].values).all()
    assert (merged["outdoor_share_main"] - merged["outdoor_share_used"]).abs().max() < 1e-12

    rebuilt = recompute(merged, merged["loss_indoor"], merged["loss_outdoor"])
    assert (rebuilt["loss_mixed_main"] - merged["combined_loss_share"]).abs().max() < 1e-12
    assert (rebuilt["workers_lost_mixed_main"] - merged["equivalent_workers_lost"]).abs().max() < 1e-6
    assert (rebuilt["VA_loss_EUR_mixed_main"] - merged["value_added_loss_EUR"]).abs().max() < 1e-3

    agri = new[new["sector_level"] == "VA_BRANCH"].copy()
    assert len(agri) == 103 * len(PERIODS)
    agri = agri.assign(
        sector_code="A-AGG", sector_description=AGRI_LABEL, VA_BRANCH_11="A", VA_BRANCH_11_DESC=AGRI_LABEL,
        outdoor_share_main=agri["outdoor_share_used"], outdoor_share_low=agri["outdoor_share_used"],
        outdoor_share_high=agri["outdoor_share_used"],
    )
    agri = recompute(agri, agri["loss_indoor"], agri["loss_outdoor"])
    assert (agri["VA_loss_EUR_mixed_main"] - agri["value_added_loss_EUR"]).abs().max() < 1e-3

    split = len(old_parts[0])
    parts = [rebuilt.iloc[:split][columns], pd.concat([rebuilt.iloc[split:], agri], ignore_index=True)[columns]]
    for path, frame in zip(PARTS, parts):
        frame.to_csv(path, index=False, compression={"method": "gzip", "compresslevel": 9, "mtime": 0})

    national = pd.read_csv(args.national)
    national = national[(national["baseline_id"] == "mean_2018_2023") & national["period_id"].isin(PERIODS)]
    labels = {p: p.split("_", 1)[1].rsplit("_", 2)[-2] + "–" + p.rsplit("_", 1)[-1] for p in PERIODS}
    national = national.assign(period_label=national["period_id"].map(labels))
    keep = ["scenario_id", "scenario_role", "damage_model", "outdoor_share_scenario", "period_id", "period_label",
            "n_runs", "workers_lost_mean", "workers_lost_p05", "workers_lost_p95", "VA_loss_EUR_mean",
            "VA_loss_EUR_p05", "VA_loss_EUR_p95", "workers_loss_share_mean", "VA_loss_share_mean"]
    records = national.sort_values(["period_id", "scenario_id"])[keep].to_dict("records")
    (ROOT / "robustness.json").write_text(json.dumps(records, ensure_ascii=False), encoding="utf-8")

    whole = pd.concat(parts)
    totals = whole.groupby("period_id")[["VA_loss_EUR_mixed_main", "workers_lost_mixed_main"]].sum()
    print(json.dumps({"rows": len(whole), "agriculture_rows": len(agri),
                      "P4_VA_loss_EUR_bn": round(totals.loc[PERIODS[-1], "VA_loss_EUR_mixed_main"] / 1e9, 3),
                      "P4_workers_lost": round(totals.loc[PERIODS[-1], "workers_lost_mixed_main"]),
                      "robustness_records": len(records)}, indent=2))


if __name__ == "__main__":
    main()
