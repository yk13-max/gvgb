import { ABBR, STATS, overall, pinScale } from '../lib/model.js';
import { initials, shortName } from '../lib/names.js';
import Crest from './Crest.jsx';
import { OFF_FORM } from '../lib/strength.js';

function Pin({ p, team, x, y, showStats, showValues, selected, onPointerDown, crest = 15, off = false }) {
  const col = team === 'red' ? 'var(--team-red)' : 'var(--team-blue)';
  // Without a handler the board is somebody else's to arrange: pins still read, but they
  // do not pick up, and the cursor says so.
  const fixed = !onPointerDown;
  return (
    <div
      onPointerDown={fixed ? undefined : (e) => onPointerDown(e, p, team)}
      style={{
        position: 'absolute',
        left: x + '%',
        top: y + '%',
        transform: 'translate(-50%,-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        cursor: fixed ? 'default' : 'grab',
        touchAction: fixed ? 'auto' : 'none',
        userSelect: 'none',
        zIndex: selected ? 5 : 2,
      }}
    >
      <div
        className="tb-pin-badge"
        style={{
          position: 'relative',
          width: 'var(--pin, 34px)',
          height: 'var(--pin, 34px)',
          borderRadius: '50%',
          background: col,
          color: 'var(--white)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-display)',
          fontWeight: 'var(--weight-bold)',
          fontSize: 'var(--pin-font, 13px)',
          border: '2px solid ' + (selected ? 'var(--color-accent)' : 'oklch(100% 0 0 / 0.75)'),
          boxShadow: selected
            ? '0 0 0 4px oklch(74% 0.16 95 / 0.35)'
            : '0 2px 6px oklch(18% 0.015 230 / 0.5)',
        }}
      >
        {initials(p.name)}
        {/* The club or country they support, tucked on the pin's shoulder. */}
        {p.club && <Crest code={p.club} size={crest} className="tb-pin-crest" />}
        {/* Off form tonight: an amber arrow on the other shoulder. */}
        {off && (
          <span className="tb-pin-off" role="img" aria-label={p.name + ' is off form'} title={p.name + ' is off form tonight' + (showValues ? ' (counts ' + OFF_FORM + ' lower)' : '')}>
            ↓
          </span>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          background: 'oklch(18% 0.015 230 / 0.72)',
          borderRadius: 'var(--radius-xs)',
          padding: '1px 5px',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'var(--pin-name, var(--text-2xs))',
            fontWeight: 'var(--weight-semibold)',
            color: 'var(--white)',
            whiteSpace: 'nowrap',
          }}
        >
          {shortName(p.name)}
        </span>
        {showValues && (
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-2xs)', color: off ? 'oklch(76% 0.16 55)' : 'var(--color-accent)' }}>
            {overall(p) - (off ? OFF_FORM : 0)}
          </span>
        )}
      </div>
      {showStats && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2,auto)',
            gap: '1px 6px',
            background: 'oklch(18% 0.015 230 / 0.78)',
            borderRadius: 'var(--radius-xs)',
            padding: '3px 5px',
          }}
        >
          {STATS.map((k) => (
            <span
              key={k}
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 8.5,
                color: 'oklch(100% 0 0 / 0.8)',
                whiteSpace: 'nowrap',
              }}
            >
              {ABBR[k]} {p.stats[k]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Pitch({ teams, pos, showStats, showValues = true, sel, onPinDown, pitchRef, offForm = [] }) {
  const line = '1.5px solid oklch(100% 0 0 / 0.28)';
  // Bigger formats get smaller pins, so eleven a side fits as well as five.
  const s = pinScale(Math.max(teams.red.length, teams.blue.length));
  const sizes = s < 1 ? { '--pin': 34 * s + 'px', '--pin-phone': Math.round(44 * s) + 'px', '--pin-font': 13 * s + 'px', '--pin-name': Math.max(9, 11 * s) + 'px' } : {};
  return (
    <div
      ref={pitchRef}
      className="tb-pitch"
      data-small={s < 1 ? '1' : '0'}
      style={{
        position: 'relative',
        background: 'oklch(18% 0.015 230)', // the pitch stays dark in both themes
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--slate-700)',
        overflow: 'hidden',
        ...sizes,
      }}
    >
      <div style={{ position: 'absolute', inset: '2.5%', border: line, borderRadius: 2 }} />
      <div style={{ position: 'absolute', left: '2.5%', right: '2.5%', top: '50%', borderTop: line }} />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: '22%',
          aspectRatio: '1',
          transform: 'translate(-50%,-50%)',
          border: line,
          borderRadius: '50%',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 5,
          height: 5,
          transform: 'translate(-50%,-50%)',
          background: 'oklch(100% 0 0 / 0.4)',
          borderRadius: '50%',
        }}
      />
      <div style={{ position: 'absolute', left: '22%', right: '22%', top: '2.5%', height: '13%', border: line, borderTop: 'none' }} />
      <div style={{ position: 'absolute', left: '36%', right: '36%', top: '2.5%', height: '5.5%', border: line, borderTop: 'none' }} />
      <div style={{ position: 'absolute', left: '22%', right: '22%', bottom: '2.5%', height: '13%', border: line, borderBottom: 'none' }} />
      <div style={{ position: 'absolute', left: '36%', right: '36%', bottom: '2.5%', height: '5.5%', border: line, borderBottom: 'none' }} />
      {['red', 'blue'].map((t) =>
        teams[t].map((p) => {
          const c = pos[p.id] || { x: 50, y: t === 'red' ? 70 : 30 };
          return (
            <Pin
              key={p.id}
              p={p}
              team={t}
              x={c.x}
              y={c.y}
              showStats={showStats}
              showValues={showValues}
              selected={sel && sel.id === p.id}
              off={offForm.includes(p.id)}
              onPointerDown={onPinDown}
              crest={Math.max(10, Math.round(15 * s))}
            />
          );
        })
      )}
      <div
        style={{
          position: 'absolute',
          left: 12,
          top: 10,
          fontFamily: 'var(--font-display)',
          fontSize: 'var(--text-lg)',
          fontWeight: 'var(--weight-bold)',
          letterSpacing: 'var(--tracking-wide)',
          color: 'var(--team-blue)',
        }}
      >
        BLUE
      </div>
      <div
        style={{
          position: 'absolute',
          left: 12,
          bottom: 10,
          fontFamily: 'var(--font-display)',
          fontSize: 'var(--text-lg)',
          fontWeight: 'var(--weight-bold)',
          letterSpacing: 'var(--tracking-wide)',
          color: 'var(--team-red)',
        }}
      >
        RED
      </div>
    </div>
  );
}
