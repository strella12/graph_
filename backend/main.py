"""FastAPI backend for HospitalShiftScheduler."""

from __future__ import annotations

import csv
import io
import os
from typing import Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from services.data_loader import HospitalDataset, load_dataset
from services.scheduler import compare_algorithms, generate_schedule

app = FastAPI(
    title="HospitalShiftScheduler API",
    description="API penjadwalan shift tenaga medis rumah sakit menggunakan Greedy Graph Coloring manual.",
    version="1.0.0",
)

# Allow local dev, Vercel previews, and custom origins via ALLOWED_ORIGINS env var
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = (
    ["*"]
    if allowed_origins_env.strip() == "*"
    else [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
)

app.add_middleware(GZipMiddleware, minimum_size=1000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load synthetic dataset once at startup
DATASET: HospitalDataset = load_dataset()


class ScheduleRequest(BaseModel):
    algorithm: str = Field(
        default="welsh_powell",
        description="Ordering heuristic: welsh_powell | dsatur | mrv_greedy",
    )
    color_strategy: str = Field(
        default="balanced",
        description="Color selection heuristic: balanced | primary_first | lexicographic",
    )
    include_rest_edges: bool = Field(
        default=True,
        description="Encode min_rest_hours conflicts directly as graph edges.",
    )
    max_shifts_per_week: Optional[int] = Field(default=None, ge=1, le=21)
    max_consecutive_days: Optional[int] = Field(default=None, ge=1, le=7)
    min_rest_hours: Optional[float] = Field(default=None, ge=0, le=48)


@app.get("/")
def root() -> Dict[str, object]:
    return {
        "app": "HospitalShiftScheduler API",
        "status": "ok",
        "dataset_type": "synthetic",
        "algorithm": "Greedy Graph Coloring (manual Python implementation)",
        "docs": "/docs",
    }


@app.get("/api/health")
def health() -> Dict[str, object]:
    return {
        "status": "healthy",
        "staff_count": len(DATASET.staff_members),
        "required_slots": sum(len(v) for v in DATASET.vertices_by_profession.values()),
    }


@app.get("/api/dataset/summary")
def dataset_summary() -> Dict[str, object]:
    return DATASET.metadata()


@app.get("/api/dataset/staff")
def get_staff() -> Dict[str, object]:
    items = []
    for s in DATASET.staff_members:
        unavail = [
            {
                "date": d,
                "shift_id": sh["shift_id"],
                "note": DATASET.availability_notes.get((s.staff_id, d, sh["shift_id"]), ""),
            }
            for d in DATASET.dates
            for sh in DATASET.shifts
            if not DATASET.availability_map.get((s.staff_id, d, sh["shift_id"]), False)
        ]
        items.append(
            {
                "staff_id": s.staff_id,
                "staff_name": s.staff_name,
                "profession": s.profession,
                "primary_unit": s.primary_unit,
                "qualified_units": sorted(s.qualified_units),
                "max_shifts_per_week": s.max_shifts_per_week,
                "max_consecutive_days": s.max_consecutive_days,
                "min_rest_hours": s.min_rest_hours,
                "unavailable_count": len(unavail),
                "unavailable_details": unavail,
            }
        )
    return {"count": len(items), "items": items}


@app.get("/api/dataset/availability")
def get_availability(
    profession: Optional[str] = Query(default=None),
    only_unavailable: bool = Query(default=False),
) -> Dict[str, object]:
    rows: List[Dict[str, object]] = []
    for _, row in DATASET.availability_df.iterrows():
        sid = str(row["staff_id"]).strip()
        staff = DATASET.staff_by_id.get(sid)
        if profession and (not staff or staff.profession != profession):
            continue
        is_avail = DATASET.availability_map.get(
            (sid, str(row["date"]).strip(), str(row["shift_id"]).strip().upper()),
            False,
        )
        if only_unavailable and is_avail:
            continue
        rows.append(
            {
                "staff_id": sid,
                "staff_name": staff.staff_name if staff else sid,
                "profession": staff.profession if staff else "",
                "date": str(row["date"]).strip(),
                "shift_id": str(row["shift_id"]).strip().upper(),
                "is_available": is_avail,
                "note": "" if str(row.get("note", "")) == "nan" else str(row.get("note", "")).strip(),
            }
        )
    return {"count": len(rows), "items": rows}


@app.get("/api/dataset/requirements")
def get_requirements() -> Dict[str, object]:
    records = DATASET.requirements_df.to_dict(orient="records")
    return {"count": len(records), "items": records}


@app.post("/api/schedule/generate")
def generate(req: ScheduleRequest) -> Dict[str, object]:
    try:
        return generate_schedule(
            dataset=DATASET,
            algorithm=req.algorithm,
            color_strategy=req.color_strategy,
            include_rest_edges=req.include_rest_edges,
            max_shifts_override=req.max_shifts_per_week,
            max_consecutive_override=req.max_consecutive_days,
            min_rest_override=req.min_rest_hours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/schedule/default")
def get_default_schedule() -> Dict[str, object]:
    return generate_schedule(
        dataset=DATASET,
        algorithm="welsh_powell",
        color_strategy="balanced",
        include_rest_edges=True,
    )


@app.get("/api/schedule/compare")
def compare(
    include_rest_edges: bool = Query(default=True),
    max_shifts_per_week: Optional[int] = Query(default=None, ge=1, le=21),
    max_consecutive_days: Optional[int] = Query(default=None, ge=1, le=7),
    min_rest_hours: Optional[float] = Query(default=None, ge=0, le=48),
) -> Dict[str, object]:
    results = compare_algorithms(
        dataset=DATASET,
        include_rest_edges=include_rest_edges,
        max_shifts_override=max_shifts_per_week,
        max_consecutive_override=max_consecutive_days,
        min_rest_override=min_rest_hours,
    )
    return {"comparisons": results}


@app.get("/api/schedule/export")
def export_csv(
    algorithm: str = Query(default="welsh_powell"),
    color_strategy: str = Query(default="balanced"),
    include_rest_edges: bool = Query(default=True),
    max_shifts_per_week: Optional[int] = Query(default=None, ge=1, le=21),
    max_consecutive_days: Optional[int] = Query(default=None, ge=1, le=7),
    min_rest_hours: Optional[float] = Query(default=None, ge=0, le=48),
) -> StreamingResponse:
    try:
        result = generate_schedule(
            dataset=DATASET,
            algorithm=algorithm,
            color_strategy=color_strategy,
            include_rest_edges=include_rest_edges,
            max_shifts_override=max_shifts_per_week,
            max_consecutive_override=max_consecutive_days,
            min_rest_override=min_rest_hours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "vertex_id",
            "requirement_id",
            "date",
            "unit",
            "shift_id",
            "shift_name",
            "start_time",
            "end_time",
            "profession",
            "slot_index",
            "staff_id",
            "staff_name",
            "primary_unit",
            "is_primary_unit",
            "status",
            "degree",
        ]
    )
    for row in result["assignments"]:
        writer.writerow(
            [
                row["vertex_id"],
                row["requirement_id"],
                row["date"],
                row["unit"],
                row["shift_id"],
                row["shift_name"],
                row["start_time"],
                row["end_time"],
                row["profession"],
                row["slot_index"],
                row["staff_id"] or "",
                row["staff_name"],
                row["primary_unit"] or "",
                row["is_primary_unit"],
                row["status"],
                row["degree"],
            ]
        )

    buf.seek(0)
    filename = f"hospital_schedule_{algorithm}_{color_strategy}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
