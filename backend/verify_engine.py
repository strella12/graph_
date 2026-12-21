"""Verification script for HospitalShiftScheduler graph coloring engine."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from services.data_loader import load_dataset
from services.scheduler import compare_algorithms, generate_schedule


def main() -> None:
    ds = load_dataset()
    meta = ds.metadata()
    print("=== DATASET METADATA ===")
    print("Data dir:", meta["data_dir"])
    print("Staff:", meta["staff_counts"])
    print("Required slots:", meta["required_slots"])
    print("Availability:", meta["availability"])
    print("Rules:", meta["rules"])

    print("\n=== ALGORITHM COMPARISON (include_rest_edges=True) ===")
    for row in compare_algorithms(ds, include_rest_edges=True):
        print(
            f"{row['label']:34s} | filled={row['filled_slots']:3d}/189 "
            f"({row['fill_rate_pct']:5.1f}%) | err={row['hard_errors']} | "
            f"primary={row['primary_unit_match_pct']:5.1f}% | "
            f"colors(D/N)={row['colors_used_dokter']:2d}/{row['colors_used_perawat']:2d} | "
            f"std(D/N)={row['dokter_std']:.2f}/{row['perawat_std']:.2f} | "
            f"{row['execution_time_ms']:.1f}ms"
        )

    print("\n=== GRAPH SUMMARY (welsh_powell, balanced) ===")
    res = generate_schedule(ds, "welsh_powell", "balanced", True)
    for prof in ("Dokter", "Perawat"):
        print(f"  {prof}: {res['graphs'][prof]['summary']}")

    print("\n=== VALIDATION CHECKS (welsh_powell, balanced) ===")
    for c in res["validation"]["checks"]:
        status = "PASS" if c["passed"] else "FAIL"
        print(f"  [{status}] {c['label']}: {c['violations']} violations")

    print("\n=== OVERLAP-ONLY MODE (include_rest_edges=False) ===")
    ov = generate_schedule(ds, "welsh_powell", "balanced", False)
    print(
        f"  Dokter edges: {ov['graphs']['Dokter']['summary']['num_edges']}, "
        f"Perawat edges: {ov['graphs']['Perawat']['summary']['num_edges']}, "
        f"filled={ov['summary']['filled_slots']}/189, err={ov['summary']['hard_error_count']}"
    )

    print("\n=== STRESS TEST (max_shifts_per_week=4) ===")
    stress = generate_schedule(ds, "welsh_powell", "balanced", True, max_shifts_override=4)
    print(
        f"  filled={stress['summary']['filled_slots']}/189 | "
        f"unfilled={stress['summary']['unfilled_slots']} | "
        f"hard_errors={stress['summary']['hard_error_count']}"
    )
    unfilled_steps = [
        s for s in stress["steps"]["Dokter"] + stress["steps"]["Perawat"] if s["status"] == "unfilled"
    ]
    if unfilled_steps:
        print(f"  Sample unfilled ({unfilled_steps[0]['vertex_id']}): {unfilled_steps[0]['reason']}")

    # Strict assertions for default schedule integrity
    assert res["summary"]["hard_error_count"] == 0, "Default schedule must have 0 hard errors!"
    assert res["summary"]["total_slots"] == 189, "Total required slots must be 189!"
    assert stress["summary"]["hard_error_count"] == 0, "Stress test must never violate hard rules!"
    print("\nALL ASSERTIONS PASSED!")


if __name__ == "__main__":
    main()
