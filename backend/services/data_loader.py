"""CSV dataset loader using Pandas.

Reads directly from the provided synthetic dataset in `DATA/` (or `data/` on
case-sensitive filesystems). Supports both:
- separate `staff_qualifications.csv` (as provided in DATA/)
- inline `qualified_units` column separated by `;` (fallback if present in staff.csv)
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Set, Tuple

import pandas as pd

from algorithms.graph import ShiftVertex
from algorithms.greedy_coloring import StaffMember

SHIFT_ORDER_MAP = {"PAGI": 0, "SORE": 1, "MALAM": 2}
UNIT_CODE_MAP = {"IGD": "IGD", "ICU": "ICU", "Rawat Inap": "RI"}


def _resolve_data_dir() -> Path:
    """Locate DATA/ or data/ folder relative to repository root."""
    repo_root = Path(__file__).resolve().parent.parent.parent
    for candidate in ("DATA", "data"):
        path = repo_root / candidate
        if path.is_dir():
            return path
    raise FileNotFoundError(f"Could not find DATA/ or data/ directory under {repo_root}")


def _parse_bool(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    text = str(value).strip().lower()
    return text in {"true", "1", "yes", "ya", "t"}


def _parse_shift_datetimes(date_str: str, start_time: str, end_time: str) -> Tuple[datetime, datetime]:
    start_dt = datetime.strptime(f"{date_str} {start_time}", "%Y-%m-%d %H:%M")
    end_dt = datetime.strptime(f"{date_str} {end_time}", "%Y-%m-%d %H:%M")
    if end_dt <= start_dt:
        # Overnight shift (e.g., MALAM 23:00 -> 07:00 next day)
        end_dt += timedelta(days=1)
    return start_dt, end_dt


@dataclass
class HospitalDataset:
    data_dir: Path
    staff_df: pd.DataFrame
    availability_df: pd.DataFrame
    requirements_df: pd.DataFrame
    qualifications_df: pd.DataFrame
    rules_df: pd.DataFrame
    staff_members: List[StaffMember]
    staff_by_id: Dict[str, StaffMember]
    availability_map: Dict[Tuple[str, str, str], bool]
    availability_notes: Dict[Tuple[str, str, str], str]
    vertices_by_profession: Dict[str, List[ShiftVertex]]
    rules: Dict[str, object]
    dates: List[str]
    units: List[str]
    shifts: List[Dict[str, str]]

    def metadata(self) -> Dict[str, object]:
        doctors = [s for s in self.staff_members if s.profession == "Dokter"]
        nurses = [s for s in self.staff_members if s.profession == "Perawat"]
        unavailable_count = sum(1 for v in self.availability_map.values() if not v)
        return {
            "dataset_type": "synthetic",
            "disclaimer": "Seluruh dataset merupakan data sintetis untuk keperluan demonstrasi akademik, bukan data rumah sakit nyata.",
            "data_dir": self.data_dir.name,
            "planning_period": {
                "start": self.dates[0] if self.dates else None,
                "end": self.dates[-1] if self.dates else None,
                "days": len(self.dates),
                "dates": self.dates,
            },
            "units": self.units,
            "shifts": self.shifts,
            "staff_counts": {
                "total": len(self.staff_members),
                "Dokter": len(doctors),
                "Perawat": len(nurses),
            },
            "required_slots": {
                "total": sum(len(vs) for vs in self.vertices_by_profession.values()),
                "Dokter": len(self.vertices_by_profession.get("Dokter", [])),
                "Perawat": len(self.vertices_by_profession.get("Perawat", [])),
            },
            "availability": {
                "total_records": len(self.availability_map),
                "available_records": len(self.availability_map) - unavailable_count,
                "unavailable_records": unavailable_count,
            },
            "rules": self.rules,
            "csv_files": {
                "staff.csv": len(self.staff_df),
                "staff_qualifications.csv": len(self.qualifications_df),
                "availability.csv": len(self.availability_df),
                "shift_requirements.csv": len(self.requirements_df),
                "scheduling_rules.csv": len(self.rules_df),
            },
        }


def load_dataset() -> HospitalDataset:
    """Load and parse all CSV files from DATA/ (or data/)."""
    data_dir = _resolve_data_dir()

    staff_df = pd.read_csv(data_dir / "staff.csv")
    availability_df = pd.read_csv(data_dir / "availability.csv")
    requirements_df = pd.read_csv(data_dir / "shift_requirements.csv")

    quals_path = data_dir / "staff_qualifications.csv"
    if quals_path.exists():
        qualifications_df = pd.read_csv(quals_path)
    else:
        rows = []
        if "qualified_units" in staff_df.columns:
            for _, row in staff_df.iterrows():
                primary = str(row["primary_unit"]).strip()
                units_raw = str(row["qualified_units"]).split(";")
                for u in units_raw:
                    unit = u.strip()
                    if unit:
                        rows.append(
                            {
                                "staff_id": str(row["staff_id"]).strip(),
                                "unit": unit,
                                "is_primary": unit == primary,
                            }
                        )
        qualifications_df = pd.DataFrame(rows, columns=["staff_id", "unit", "is_primary"])

    rules_path = data_dir / "scheduling_rules.csv"
    rules: Dict[str, object] = {
        "max_shifts_per_week": 5,
        "min_rest_hours": 11,
        "max_consecutive_days": 5,
        "doctor_per_unit_shift": 1,
        "nurse_per_unit_shift": 2,
        "planning_period_days": 7,
        "dataset_type": "synthetic",
    }
    if rules_path.exists():
        rules_df = pd.read_csv(rules_path)
        for _, row in rules_df.iterrows():
            key = str(row["rule"]).strip()
            raw_val = row["value"]
            try:
                num = float(raw_val)
                rules[key] = int(num) if num.is_integer() else num
            except (ValueError, TypeError):
                rules[key] = str(raw_val).strip()
    else:
        rules_df = pd.DataFrame(columns=["rule", "value", "description"])

    # Build qualification lookup per staff_id
    quals_map: Dict[str, Set[str]] = {}
    for _, row in qualifications_df.iterrows():
        sid = str(row["staff_id"]).strip()
        unit = str(row["unit"]).strip()
        quals_map.setdefault(sid, set()).add(unit)

    staff_members: List[StaffMember] = []
    staff_by_id: Dict[str, StaffMember] = {}
    for _, row in staff_df.iterrows():
        sid = str(row["staff_id"]).strip()
        primary = str(row["primary_unit"]).strip()
        qualified: Set[str] = set(quals_map.get(sid, set()))

        if "qualified_units" in staff_df.columns and pd.notna(row.get("qualified_units")):
            for u in str(row["qualified_units"]).split(";"):
                unit = u.strip()
                if unit:
                    qualified.add(unit)
        qualified.add(primary)

        member = StaffMember(
            staff_id=sid,
            staff_name=str(row["staff_name"]).strip(),
            profession=str(row["profession"]).strip(),
            primary_unit=primary,
            qualified_units=qualified,
            max_shifts_per_week=int(row["max_shifts_per_week"]),
            max_consecutive_days=int(row["max_consecutive_days"]),
            min_rest_hours=float(row["min_rest_hours"]),
        )
        staff_members.append(member)
        staff_by_id[sid] = member

    # Build availability lookup
    availability_map: Dict[Tuple[str, str, str], bool] = {}
    availability_notes: Dict[Tuple[str, str, str], str] = {}
    for _, row in availability_df.iterrows():
        key = (
            str(row["staff_id"]).strip(),
            str(row["date"]).strip(),
            str(row["shift_id"]).strip().upper(),
        )
        availability_map[key] = _parse_bool(row["is_available"])
        availability_notes[key] = "" if pd.isna(row.get("note")) else str(row["note"]).strip()

    # Expand shift requirements into graph vertices
    dates = sorted({str(d).strip() for d in requirements_df["date"].tolist()})
    date_index_map = {d: i for i, d in enumerate(dates)}

    unit_order = ["IGD", "ICU", "Rawat Inap"]
    seen_units = {str(u).strip() for u in requirements_df["unit"].tolist()}
    units = [u for u in unit_order if u in seen_units] + sorted(seen_units - set(unit_order))

    shifts_info_map: Dict[str, Dict[str, str]] = {}
    vertices_by_profession: Dict[str, List[ShiftVertex]] = {"Dokter": [], "Perawat": []}

    for _, row in requirements_df.iterrows():
        req_id = str(row["requirement_id"]).strip()
        d_str = str(row["date"]).strip()
        unit = str(row["unit"]).strip()
        shift_id = str(row["shift_id"]).strip().upper()
        shift_name = str(row["shift_name"]).strip()
        start_time = str(row["start_time"]).strip()
        end_time = str(row["end_time"]).strip()
        profession = str(row["profession"]).strip()
        count = int(row["required_count"])

        shifts_info_map[shift_id] = {
            "shift_id": shift_id,
            "shift_name": shift_name,
            "start_time": start_time,
            "end_time": end_time,
        }

        start_dt, end_dt = _parse_shift_datetimes(d_str, start_time, end_time)
        prof_code = "D" if profession == "Dokter" else "N"
        unit_code = UNIT_CODE_MAP.get(unit, unit.upper().replace(" ", ""))
        short_date = d_str.replace("-", "")[4:]  # MMDD e.g. 0104

        for slot in range(1, count + 1):
            vertex_id = f"{prof_code}-{unit_code}-{short_date}-{shift_id}-S{slot}"
            vertex = ShiftVertex(
                vertex_id=vertex_id,
                requirement_id=req_id,
                slot_index=slot,
                date=d_str,
                unit=unit,
                shift_id=shift_id,
                shift_name=shift_name,
                start_time=start_time,
                end_time=end_time,
                start_dt=start_dt,
                end_dt=end_dt,
                profession=profession,
                day_index=date_index_map[d_str],
                shift_order=SHIFT_ORDER_MAP.get(shift_id, 99),
            )
            vertices_by_profession.setdefault(profession, []).append(vertex)

    shifts = sorted(
        shifts_info_map.values(),
        key=lambda s: SHIFT_ORDER_MAP.get(s["shift_id"], 99),
    )

    return HospitalDataset(
        data_dir=data_dir,
        staff_df=staff_df,
        availability_df=availability_df,
        requirements_df=requirements_df,
        qualifications_df=qualifications_df,
        rules_df=rules_df,
        staff_members=staff_members,
        staff_by_id=staff_by_id,
        availability_map=availability_map,
        availability_notes=availability_notes,
        vertices_by_profession=vertices_by_profession,
        rules=rules,
        dates=dates,
        units=units,
        shifts=shifts,
    )
