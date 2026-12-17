import { Icon, IconButton } from '../ds/index.js';
import { ABBR, SHORT, STATS, overall } from '../lib/model.js';
import { initials, shortName } from '../lib/names.js';
import Crest from './Crest.jsx';
import { OFF_FORM } from '../lib/strength.js';

// The "off form" tick: a knock or low fitness tonight, so the player counts three points
// lower in the balance. A real checkbox, outside the card's own click, so ticking it never
// benches or picks the player.
export function OffFormBox({ p, off, onOffForm, canEdit, compact = false }) {
  if (!onOffForm) return null;
  return (
    <label
      className="tb-offform"
      data-on={off ? '1' : '0'}
      data-compact={compact ? '1' : '0'}
      title={off ? p.name + ' is off form tonight: counts ' + OFF_FORM + ' points lower' : 'Mark ' + p.name + ' off form (injury or low fitness): ' + OFF_FORM + ' points lower tonight'}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={off}
        disabled={!canEdit}
        aria-label={'Off form: ' + p.name}
        onChange={() => onOffForm(p.id)}
      />
      <span>{compact ? 'Off' : 'Off form'}</span>
    </label>
  );
}

export function StatRow({ k, v }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span
        style={{
          fontFamily: 'var(--font-body)',
          fontSize: 'var(--text-2xs)',
          color: 'var(--color-text-tertiary)',
          letterSpacing: 'var(--tracking-wide)',
          width: 26,
        }}
      >
        {ABBR[k]}
      </span>
      <div
        style={{
          flex: 1,
          height: 4,
          background: 'var(--slate-100)',
          borderRadius: 'var(--radius-full)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: v + '%',
            height: '100%',
            background: v >= 80 ? 'var(--color-primary)' : v >= 55 ? 'var(--green-400)' : 'var(--slate-300)',
          }}
        />
      </div>
      <span
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 'var(--text-2xs)',
          color: 'var(--color-text-secondary)',
          width: 18,
          textAlign: 'right',
        }}
      >
        {v}
      </span>
    </div>
  );
}

// Mini view: name and overall only, for scanning a long roster or picking a squad fast.
export function MiniPlayerCard({ p, selected, team, onToggle, canEdit = true, showValues = true, off = false, onOffForm }) {
  const teamColor = team === 'red' ? 'var(--team-red)' : team === 'blue' ? 'var(--team-blue)' : null;
  return (
    <div className="tb-minirow" data-on={selected ? '1' : '0'}>
    <button
      type="button"
      className="tb-mini"
      data-on={selected ? '1' : '0'}
      aria-pressed={selected}
      title={p.name + (selected ? (team ? ' — ' + team + ' team' : ' — in squad') : ' — benched')}
      disabled={!canEdit}
      onClick={() => canEdit && onToggle(p.id)}
      style={{
        borderColor: selected ? teamColor || 'var(--color-primary)' : 'var(--color-border)',
        cursor: canEdit ? 'pointer' : 'default',
      }}
    >
      <span className="tb-mini-name">
        {p.club && <Crest code={p.club} size={13} className="tb-mini-crest" />}
        <span className="tb-mini-full">{p.name}</span>
        <span className="tb-mini-short">{shortName(p.name)}</span>
      </span>
      {showValues && (
        <span
          className="tb-mini-ovr"
          data-off={off ? '1' : '0'}
          style={{ color: off ? 'var(--color-warning-strong)' : selected && teamColor ? teamColor : 'var(--color-text-primary)' }}
        >
          {overall(p) - (off ? OFF_FORM : 0)}
        </span>
      )}
    </button>
    <OffFormBox p={p} off={off} onOffForm={onOffForm} canEdit={canEdit} compact />
    </div>
  );
}

export default function PlayerCard({ p, selected, team, onToggle, onEdit, onDelete, canEdit = true, showValues = true, off = false, onOffForm }) {
  const ovr = overall(p);
  const teamColor = team === 'red' ? 'var(--team-red)' : team === 'blue' ? 'var(--team-blue)' : null;
  return (
    <div
      onClick={canEdit ? () => onToggle(p.id) : undefined}
      role={canEdit ? 'button' : undefined}
      tabIndex={canEdit ? 0 : undefined}
      aria-pressed={canEdit ? selected : undefined}
      onKeyDown={(e) => {
        if (canEdit && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onToggle(p.id);
        }
      }}
      style={{
        cursor: canEdit ? 'pointer' : 'default',
        background: 'var(--color-surface)',
        border: '1px solid ' + (selected ? teamColor || 'var(--color-primary)' : 'var(--color-border)'),
        borderRadius: 'var(--radius-md)',
        padding: 12,
        opacity: selected ? 1 : 0.55,
        boxShadow: selected ? 'var(--shadow-sm)' : 'none',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'var(--font-display)',
              fontWeight: 'var(--weight-semibold)',
              fontSize: 13,
              background: teamColor && selected ? teamColor : 'var(--green-100)',
              color: teamColor && selected ? 'var(--white)' : 'var(--green-700)',
            }}
          >
            {initials(p.name)}
          </div>
          {p.club && <Crest code={p.club} size={16} className="tb-card-crest" />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: 'var(--text-sm)',
              fontWeight: 'var(--weight-semibold)',
              color: 'var(--color-text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {p.name}
          </div>
          {(p.nicknames || []).length > 0 && (
            <div
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-2xs)',
                color: 'var(--color-text-tertiary)',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                marginTop: 1,
              }}
            >
              aka {p.nicknames.join(', ')}
            </div>
          )}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
            <span
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-2xs)',
                fontWeight: 'var(--weight-semibold)',
                letterSpacing: 'var(--tracking-wide)',
                color: 'var(--color-primary)',
                background: 'var(--color-primary-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '1px 5px',
              }}
            >
              {SHORT[p.pos]}
            </span>
            {(p.alt || []).map((a) => (
              <span
                key={a}
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: 'var(--text-2xs)',
                  color: 'var(--color-text-tertiary)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '1px 5px',
                }}
              >
                {SHORT[a]}
              </span>
            ))}
          </div>
        </div>
        {showValues && (
        <div style={{ textAlign: 'right' }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--text-xl)',
              fontWeight: 'var(--weight-bold)',
              color: off ? 'var(--color-warning-strong)' : 'var(--color-text-primary)',
              lineHeight: 1,
            }}
            title={off ? 'Rated ' + ovr + ', counting ' + (ovr - OFF_FORM) + ' tonight while off form' : undefined}
          >
            {off ? ovr - OFF_FORM : ovr}
          </div>
          <div
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: 9,
              letterSpacing: 'var(--tracking-widest)',
              color: off ? 'var(--color-warning-strong)' : 'var(--color-text-tertiary)',
            }}
          >
            {off ? 'OVR −' + OFF_FORM : 'OVR'}
          </div>
        </div>
        )}
      </div>
      {showValues && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 12px' }}>
          {STATS.map((k) => (
            <StatRow key={k} k={k} v={Number(p.stats[k]) || 0} />
          ))}
        </div>
      )}
      <div
        style={{
          display: 'flex',
          gap: 6,
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '1px solid var(--color-border)',
          paddingTop: 8,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'var(--text-2xs)',
            letterSpacing: 'var(--tracking-wide)',
            color: selected ? 'var(--color-primary)' : 'var(--color-text-tertiary)',
            textTransform: 'uppercase',
            fontWeight: 'var(--weight-semibold)',
          }}
        >
          {selected ? (team ? team + ' team' : 'in squad') : 'benched'}
        </span>
        <OffFormBox p={p} off={off} onOffForm={onOffForm} canEdit={canEdit} />
        <div style={{ display: 'flex', gap: 4, visibility: canEdit ? 'visible' : 'hidden' }} aria-hidden={!canEdit}>
          <IconButton
            icon={<Icon name="pencil" size={14} />}
            tabIndex={canEdit ? 0 : -1}
            aria-label={'Edit ' + p.name}
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(p);
            }}
          />
          <IconButton
            icon={<Icon name="trash-2" size={14} />}
            aria-label={'Delete ' + p.name}
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(p.id);
            }}
          />
        </div>
      </div>
    </div>
  );
}
