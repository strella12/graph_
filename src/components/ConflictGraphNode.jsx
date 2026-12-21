import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { hexToRgba, UNFILLED_STYLE } from '../utils/colors.js';

function ConflictGraphNode({ data }) {
  const {
    vertex,
    staffColor,
    selected,
    dimmed,
  } = data;

  const isUnfilled = vertex.status === 'UNFILLED' || !vertex.assignedStaffId;

  const borderColor = isUnfilled
    ? UNFILLED_STYLE.border
    : staffColor || '#789889';

  const barBg = isUnfilled
    ? UNFILLED_STYLE.bg
    : hexToRgba(staffColor || '#789889', 0.14);

  const barText = isUnfilled
    ? UNFILLED_STYLE.text
    : '#25352F';

  const dotColor = isUnfilled
    ? UNFILLED_STYLE.dot
    : staffColor || '#789889';

  return (
    <div
      className={`vertex-node ${selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
      style={{
        borderColor,
        background: isUnfilled ? '#FFFBFB' : '#FFFFFF',
      }}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0 }} />
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />

      <div className="vertex-node-top">
        <span className="vertex-unit">{vertex.unit}</span>
        <span className="vertex-degree" title={`Degree: ${vertex.degree}`}>
          d={vertex.degree}
        </span>
      </div>

      <div className="vertex-shift">
        {vertex.date.slice(5)} · {vertex.shift_name} · S{vertex.slot}
      </div>

      <div
        className="vertex-staff-bar"
        style={{
          backgroundColor: barBg,
          color: barText,
        }}
      >
        <span
          className="vertex-color-dot"
          style={{ backgroundColor: dotColor }}
        />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {isUnfilled ? 'UNFILLED' : vertex.assignedStaffId}
        </span>
      </div>

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0 }} />
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

export default memo(ConflictGraphNode);
