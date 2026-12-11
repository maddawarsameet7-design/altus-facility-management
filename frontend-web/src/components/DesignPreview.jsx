import React, { useState } from 'react';
import {
  Buildings,
  CheckCircle,
  ClipboardText,
  Clock,
  Funnel,
  Layout,
  MapPin,
  Plus,
  ShieldCheck,
  Swatches,
  UserSwitch,
  WarningCircle,
} from '@phosphor-icons/react';
import { useTheme } from '../context/ThemeContext';
import {
  AppShell,
  Button,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  FormField,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  Toast,
  Tooltip,
} from './ocean';
import './ocean/Ocean.css';

const SAMPLE_SHIFTS = [
  { id: 's1', post: 'Main Gate Security', shift: '06:00 - 14:00 IST', worker: 'Ramesh Kulkarni', clockIn: '05:56 IST', distance: '42 m', flags: 'Verified GPS', status: 'present' },
  { id: 's2', post: 'Tower A Housekeeping', shift: '07:00 - 15:00 IST', worker: 'Sunita Kamble', clockIn: '07:18 IST', distance: '68 m', flags: '18m late', status: 'late' },
  { id: 's3', post: 'Basement B1 Patrol', shift: '06:00 - 14:00 IST', worker: 'Unassigned', clockIn: '--:--', distance: '--', flags: 'No reliever', status: 'unfilled' },
  { id: 's4', post: 'Clubhouse & Pool', shift: '08:00 - 16:00 IST', worker: 'Mahesh Pawar', clockIn: '07:58 IST', distance: '190 m', flags: 'Outside 100m', status: 'needs_review' },
  { id: 's5', post: 'Rear Gate Dispatch', shift: '06:00 - 14:00 IST', worker: 'Anil Jadhav', clockIn: '--:--', distance: '--', flags: 'Marked absent', status: 'absent' },
  { id: 's6', post: 'Tower B Lobby', shift: '07:00 - 15:00 IST', worker: 'Priya Shinde (Reliever)', clockIn: '06:59 IST', distance: '31 m', flags: 'Reliever active', status: 'covered' },
];

const SAMPLE_CANDIDATES = [
  { id: 'c1', name: 'Vikram Sawant', role: 'Security Guard', distance: '1.4 km away', rating: '4.8', shiftFit: 'Available now' },
  { id: 'c2', name: 'Deepak More', role: 'Security Guard', distance: '2.1 km away', rating: '4.6', shiftFit: 'Available in 20m' },
  { id: 'c3', name: 'Sanjay Bhosale', role: 'Reliever Pool', distance: '3.0 km away', rating: '4.7', shiftFit: 'Available now' },
];

const SAMPLE_AREAS = [
  { area: 'Tower A Common Lobbies', completed: 18, total: 20, pct: 90, supervisor: 'S. Deshmukh' },
  { area: 'Tower B & Service Stairs', completed: 14, total: 16, pct: 88, supervisor: 'S. Deshmukh' },
  { area: 'Basement Parking B1-B2', completed: 9, total: 12, pct: 75, supervisor: 'R. Nair' },
  { area: 'Main Gate & Perimeter', completed: 12, total: 12, pct: 100, supervisor: 'R. Nair' },
];

const SAMPLE_QUALITY_BREAKDOWN = [
  { metric: 'Shift Attendance Punctuality', weight: '35%', score: '31 / 35' },
  { metric: 'Area Checklist Completion', weight: '35%', score: '30 / 35' },
  { metric: 'Complaint SLA Resolution', weight: '20%', score: '18 / 20' },
  { metric: 'Supervisor Audit Spot-Checks', weight: '10%', score: '9 / 10' },
];

const CANDIDATE_PALETTES = [
  {
    id: 'obsidian-teal',
    name: '1. Obsidian Ink & Deep Pine Teal (Recommended)',
    accent: '#18181B',
    secondary: '#0F766E',
    paper: '#F6F6F4',
    surface: '#FFFFFF',
    text: '#141413',
    note: 'Crisp Linear/Stripe-grade neutral alabaster, obsidian CTA, calm pine-teal accent.',
  },
  {
    id: 'slate-cobalt',
    name: '2. Altsan Slate & Cobalt Ink',
    accent: '#101828',
    secondary: '#1668E3',
    paper: '#F4F6F9',
    surface: '#FFFFFF',
    text: '#101828',
    note: 'Derived from Altsan.com slate-mist & cobalt blue.',
  },
  {
    id: 'stone-coral',
    name: '3. Warm Stone & Terracotta Coral',
    accent: '#C94A2A',
    secondary: '#1D5C63',
    paper: '#F7F5F1',
    surface: '#FCFBF9',
    text: '#26231F',
    note: 'Warm parchment & coral-red accent.',
  },
];

export default function DesignPreview() {
  const { isDark, toggleTheme } = useTheme();
  const [section, setSection] = useState('day-board');
  const [fontPairing, setFontPairing] = useState('sora');
  const [paletteId, setPaletteId] = useState('obsidian-teal');
  const [statusFilter, setStatusFilter] = useState('all');
  const [shiftSearch, setShiftSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [areaViewMode, setAreaViewMode] = useState('bars');
  const [complaintArea, setComplaintArea] = useState('tower-a');
  const [complaintTitle, setComplaintTitle] = useState('');
  const [complaintError, setComplaintError] = useState('');

  const applyFontPairing = (next) => {
    setFontPairing(next);
    if (next === 'work-sans') {
      document.documentElement.setAttribute('data-font-pairing', 'work-sans');
    } else {
      document.documentElement.removeAttribute('data-font-pairing');
    }
  };

  const filteredShifts = SAMPLE_SHIFTS.filter((s) => {
    if (statusFilter === 'attention' && !['late', 'needs_review'].includes(s.status)) return false;
    if (statusFilter === 'unfilled' && !['unfilled', 'absent'].includes(s.status)) return false;
    if (statusFilter === 'present' && !['present', 'covered'].includes(s.status)) return false;
    if (shiftSearch.trim()) {
      const q = shiftSearch.trim().toLowerCase();
      return s.post.toLowerCase().includes(q) || s.worker.toLowerCase().includes(q);
    }
    return true;
  });

  const shiftColumns = [
    {
      key: 'post',
      label: 'Post & Shift',
      render: (val, row) => (
        <div>
          <div style={{ fontWeight: 500 }}>{val}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} className="tabular-nums">{row.shift}</div>
        </div>
      ),
    },
    {
      key: 'worker',
      label: 'Worker',
      render: (val) => {
        const initials = val === 'Unassigned' ? '--' : val.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '9999px',
                background: val === 'Unassigned' ? 'var(--bg-sunken)' : 'var(--btn-primary-bg)',
                color: val === 'Unassigned' ? 'var(--text-muted)' : 'var(--btn-primary-text)',
                fontSize: '11px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {initials}
            </span>
            <span>{val}</span>
          </div>
        );
      },
    },
    { key: 'clockIn', label: 'Clock-in', numeric: true },
    { key: 'distance', label: 'Distance', numeric: true },
    { key: 'flags', label: 'Flags' },
    { key: 'status', label: 'Status', render: (v) => <StatusBadge status={v} /> },
    {
      key: 'action',
      label: 'Action',
      render: (_, row) =>
        ['unfilled', 'absent'].includes(row.status) ? (
          <Button
            variant="secondary"
            icon={UserSwitch}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedShift(row);
              setDrawerOpen(true);
            }}
          >
            Replace
          </Button>
        ) : (
          <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>No action</span>
        ),
    },
  ];

  const navItems = [
    { path: 'day-board', label: 'Supervisor Day Board', icon: Layout },
    { path: 'chairman', label: 'Chairman Overview', icon: Buildings },
    { path: 'style-tile', label: 'Style Tile & Tokens', icon: Swatches },
  ];

  return (
    <AppShell
      currentRole="supervisor"
      currentUser="Sameet Maddawar"
      currentSociety={{ id: 'demo-soc', name: 'Altus Prime Society (Preview)' }}
      navItems={navItems}
      activePath={section}
      onNavigate={setSection}
      onToggleTheme={toggleTheme}
      isDark={isDark}
      sidebarVariant="themed"
    >
      <div style={{ display: 'grid', gap: '20px' }}>
        {/* Preview Control Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            padding: '10px 14px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 'var(--radius-panel)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <StatusBadge status="needs_review" label="SAMPLE DATA · PREVIEW" />
            <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
              Sora 600 + Inter · Obsidian Ink &amp; Pine Teal
            </span>
          </div>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button
              variant={fontPairing === 'sora' ? 'primary' : 'secondary'}
              onClick={() => applyFontPairing('sora')}
            >
              Sora + Inter
            </Button>
            <Button
              variant={fontPairing === 'work-sans' ? 'primary' : 'secondary'}
              onClick={() => applyFontPairing('work-sans')}
            >
              Work Sans + Inter
            </Button>
          </div>
        </div>

        <Tabs
          activeKey={section}
          onChange={setSection}
          items={[
            { key: 'style-tile', label: '1. Style Tile (Fonts & Palettes)' },
            { key: 'day-board', label: '2. Supervisor Day Board' },
            { key: 'chairman', label: '3. Chairman Overview' },
          ]}
        />

        {/* 1. STYLE TILE */}
        {section === 'style-tile' && (
          <div style={{ display: 'grid', gap: '24px' }}>
            <PageHeader
              eyebrow="Altsan Design System · Style Tile"
              title="Typography, Warm Stone Palettes & Radix Primitives"
              subtitle="Flat tonal surfaces, 1px hairline borders, zero gradients, zero blur. Choose 1 font pairing and 1 palette."
              actions={
                <Tooltip text="Opens Radix Dialog with automatic focus trap">
                  <Button variant="primary" onClick={() => setDialogOpen(true)}>Test Radix Dialog</Button>
                </Tooltip>
              }
            />

            {/* Type Scale & Bilingual Samples */}
            <section
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                padding: '20px',
                display: 'grid',
                gap: '16px',
              }}
            >
              <h2 className="ocean-h2" style={{ margin: 0 }}>
                Type Scale (12 / 13 / 14 / 16 / 20 / 28 / 40 px) · Active: {fontPairing === 'sora' ? 'Pairing A (Sora 600 + Inter 400/500)' : 'Pairing B (Work Sans 400/500/600 + Inter Tabular)'}
              </h2>
              <div style={{ display: 'grid', gap: '10px', borderTop: '1px solid var(--border-hairline)', paddingTop: '12px' }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '40px', fontWeight: 600, lineHeight: 1.1 }} className="tabular-nums">
                  Rs 1,23,456.00 · 94.2%
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 600, lineHeight: 1.2 }}>
                  Supervisor Day Board — 08:05 IST
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '20px', fontWeight: 600 }}>
                  Attendance summary &amp; shift replacement candidates
                </div>
                <div style={{ fontSize: '16px', fontWeight: 500 }}>
                  Tower A Common Lobbies — 18 of 20 checklists verified
                </div>
                <div style={{ fontSize: '14px', lineHeight: 1.55 }}>
                  Plain operational English copy: Guard Ramesh Kulkarni clocked in at Main Gate at 05:56 IST within 42 m of post perimeter.
                </div>
                <div style={{ fontSize: '14px', lineHeight: 1.6, padding: '10px 12px', background: 'var(--bg-sunken)', borderRadius: 'var(--radius-control)' }}>
                  <strong>Hindi Wrap Check (Devanagari):</strong> सफाई कर्मचारी मुख्य द्वार और बेसमेंट पार्किंग की सुबह की पाली में समय पर उपस्थित हुए हैं और सभी जाँच बिंदु पूरे किए गए हैं। कोई भी अनावश्यक विलंब दर्ज नहीं किया गया है।
                </div>
                <div style={{ fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
                  TINY UPPERCASE LABEL · 12PX TRACKED
                </div>
              </div>
            </section>

            {/* 3 Candidate Palettes */}
            <section
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                padding: '20px',
                display: 'grid',
                gap: '14px',
              }}
            >
              <h2 className="ocean-h2" style={{ margin: 0 }}>3 Candidate Palettes (Select to Preview)</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
                {CANDIDATE_PALETTES.map((pal) => (
                  <div
                    key={pal.id}
                    style={{
                      padding: '14px',
                      borderRadius: 'var(--radius-panel)',
                      border: `1px solid ${paletteId === pal.id ? pal.accent : 'var(--border-hairline)'}`,
                      background: pal.paper,
                      color: pal.text,
                      display: 'grid',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{pal.name}</div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {[pal.paper, pal.surface, pal.text, pal.accent, pal.secondary].map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '4px',
                            background: hex,
                            border: '1px solid rgba(38,35,31,0.2)',
                          }}
                        />
                      ))}
                    </div>
                    <div style={{ fontSize: '12px', color: '#5A544B' }}>{pal.note}</div>
                    <button
                      type="button"
                      onClick={() => setPaletteId(pal.id)}
                      style={{
                        minHeight: '32px',
                        padding: '4px 10px',
                        borderRadius: '4px',
                        border: '1px solid transparent',
                        background: pal.accent,
                        color: '#FCFBF9',
                        fontSize: '12px',
                        fontWeight: 500,
                        cursor: 'pointer',
                        justifySelf: 'start',
                      }}
                    >
                      {paletteId === pal.id ? 'Selected' : 'Preview Palette'}
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Status Badges & Form Controls */}
            <section
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                padding: '20px',
                display: 'grid',
                gap: '16px',
              }}
            >
              <h2 className="ocean-h2" style={{ margin: 0 }}>Status Badges (Icon + Label + Shape) &amp; Controls</h2>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <StatusBadge status="present" />
                <StatusBadge status="late" />
                <StatusBadge status="absent" />
                <StatusBadge status="unfilled" />
                <StatusBadge status="covered" />
                <StatusBadge status="needs_review" />
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <Button variant="primary" icon={Plus} onClick={() => setToastMsg('Sample toast: Shift updated at 08:05 IST.')}>
                  Primary + Toast
                </Button>
                <Button variant="secondary" icon={Funnel}>Secondary</Button>
                <Button variant="quiet">Quiet Action</Button>
                <Button variant="destructive">Destructive</Button>
              </div>
              <EmptyState
                icon={ClipboardText}
                title="No pending incident flags"
                description="All active shift clock-ins match assigned post perimeters."
              />
            </section>
          </div>
        )}

        {/* 2. SUPERVISOR DAY BOARD PREVIEW */}
        {section === 'day-board' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <PageHeader
              eyebrow="Sample Data · Supervisor Operations"
              title="Supervisor Day Board"
              subtitle="Today's roster across 6 posts · Times in IST · Click Replace on Unfilled/Absent rows."
              actions={
                <Button variant="primary" icon={Plus} onClick={() => setToastMsg('Sample: Add Shift modal triggered.')}>
                  Add Shift
                </Button>
              }
            />

            {/* Obsidian Anchor Strip (Inspired by Reference 2 & 3) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(240px, 1.3fr) repeat(4, minmax(110px, 1fr))',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '16px 20px',
                  background: '#18181B',
                  color: '#F4F4F5',
                  display: 'grid',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  <span>Live Shift Coverage</span>
                  <span style={{ color: '#FBBF24', fontWeight: 600 }} className="tabular-nums">66.7%</span>
                </div>
                <div style={{ height: '6px', background: '#27272A', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: '66.7%', height: '100%', background: '#F59E0B' }} />
                </div>
                <div style={{ fontSize: '12.5px', color: '#D4D4D8' }}>
                  2 posts need immediate reliever assignment
                </div>
              </div>
              {[
                ['Total Shifts', '6'],
                ['Present', '2'],
                ['Late / Review', '2'],
                ['Unfilled / Absent', '2'],
              ].map(([lbl, val], idx) => (
                <div
                  key={lbl}
                  style={{
                    padding: '16px',
                    borderRight: idx < 3 ? '1px solid var(--border-hairline)' : 'none',
                    display: 'grid',
                    alignContent: 'center',
                  }}
                >
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {lbl}
                  </div>
                  <div className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '24px', fontWeight: 600, marginTop: '4px' }}>
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Filter & Search Toolbar (Apple / Reference 1 style) */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
                padding: '10px 12px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  ['all', 'All (6)'],
                  ['present', 'Covered / Present (3)'],
                  ['attention', 'Late / Review (2)'],
                  ['unfilled', 'Unfilled / Absent (2)'],
                ].map(([key, label]) => (
                  <Button
                    key={key}
                    variant={statusFilter === key ? 'primary' : 'secondary'}
                    onClick={() => setStatusFilter(key)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
              <div style={{ width: '240px' }}>
                <input
                  className="ocean-input"
                  placeholder="Search post or worker..."
                  value={shiftSearch}
                  onChange={(e) => setShiftSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Split Workspace: Dense Shift Table + Live Dispatch Workflow */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.7fr) minmax(280px, 0.9fr)', gap: '16px', alignItems: 'start' }}>
              <DataTable
                caption="Supervisor Day Board Sample Shifts"
                columns={shiftColumns}
                data={filteredShifts}
              />

              {/* Connected Workflow Steps (Inspired by Reference 3) */}
              <aside
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-panel)',
                  padding: '16px',
                  display: 'grid',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 600 }}>Dispatch Queue</h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Live</span>
                </div>
                {[
                  { step: '1', title: 'Allocate Reliever · Basement B1', meta: '06:00 - 14:00 IST · Unfilled', active: true },
                  { step: '2', title: 'Verify Perimeter · Clubhouse', meta: 'Mahesh Pawar · 190m flag', active: false },
                  { step: '3', title: 'Confirm Replacement · Rear Gate', meta: 'Anil Jadhav · Marked absent', active: false },
                ].map((item) => (
                  <div
                    key={item.step}
                    style={{
                      padding: '12px',
                      borderRadius: 'var(--radius-panel)',
                      border: `1px solid ${item.active ? '#18181B' : 'var(--border-hairline)'}`,
                      background: item.active ? '#18181B' : 'var(--bg-page)',
                      color: item.active ? '#F4F4F5' : 'var(--text-primary)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '13.5px', fontWeight: 500 }}>{item.title}</div>
                      <div style={{ fontSize: '12px', color: item.active ? '#A1A1AA' : 'var(--text-muted)', marginTop: '2px' }}>
                        {item.meta}
                      </div>
                    </div>
                    <Button
                      variant={item.active ? 'secondary' : 'quiet'}
                      onClick={() => {
                        setSelectedShift(SAMPLE_SHIFTS[2]);
                        setDrawerOpen(true);
                      }}
                    >
                      Open
                    </Button>
                  </div>
                ))}
              </aside>
            </div>
          </div>
        )}

        {/* 3. CHAIRMAN OVERVIEW PREVIEW */}
        {section === 'chairman' && (
          <div style={{ display: 'grid', gap: '20px' }}>
            <PageHeader
              eyebrow="Sample Data · Society Governance"
              title="Chairman Overview"
              subtitle="Daily staffing summary, area checklist completion, quality score breakdown, and resident complaints."
            />

            {/* Split Pane: Staffing & Attendance Definition List + Quality Score Breakdown */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              <section
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-panel)',
                  padding: '16px',
                  display: 'grid',
                  gap: '12px',
                  alignContent: 'start',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Staffing &amp; Attendance Today</h2>
                  <ShieldCheck size={20} weight="regular" aria-hidden="true" />
                </div>
                <dl style={{ margin: 0, display: 'grid', gap: '8px', fontSize: '14px' }}>
                  {[
                    ['Scheduled Workers', '24'],
                    ['Present On-Time', '19 (79.2%)'],
                    ['Late Clock-In', '2'],
                    ['Covered by Reliever', '2'],
                    ['Unfilled Posts', '1'],
                    ['Monthly Contract Value', 'Rs 1,23,456.00'],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '6px', borderBottom: '1px solid var(--border-hairline)' }}>
                      <dt style={{ color: 'var(--text-muted)' }}>{k}</dt>
                      <dd className="tabular-nums" style={{ margin: 0, fontWeight: 500 }}>{v}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              <section
                style={{
                  background: '#18181B',
                  color: '#F4F4F5',
                  border: '1px solid #27272A',
                  borderRadius: 'var(--radius-panel)',
                  padding: '16px',
                  display: 'grid',
                  gap: '12px',
                  alignContent: 'start',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#A1A1AA', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                      Site Quality Index
                    </div>
                    <h2 style={{ margin: '2px 0 0', fontSize: '16px', fontWeight: 600, color: '#FFFFFF' }}>Score Breakdown</h2>
                  </div>
                  <span className="tabular-nums" style={{ fontFamily: 'var(--font-display)', fontSize: '32px', fontWeight: 600, color: '#FBBF24' }}>
                    88 / 100
                  </span>
                </div>
                <div style={{ display: 'grid', gap: '8px', borderTop: '1px solid #27272A', paddingTop: '10px' }}>
                  {SAMPLE_QUALITY_BREAKDOWN.map((row) => (
                    <div key={row.metric} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', paddingBottom: '6px', borderBottom: '1px solid #27272A' }}>
                      <span style={{ color: '#D4D4D8' }}>{row.metric} ({row.weight})</span>
                      <strong className="tabular-nums" style={{ color: '#FFFFFF' }}>{row.score}</strong>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Checklist Completion by Area (Direct Labels + Table Alternative) */}
            <section
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                padding: '16px',
                display: 'grid',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Checklist Completion by Area</h2>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <Button variant={areaViewMode === 'bars' ? 'primary' : 'secondary'} onClick={() => setAreaViewMode('bars')}>
                    Bar View
                  </Button>
                  <Button variant={areaViewMode === 'table' ? 'primary' : 'secondary'} onClick={() => setAreaViewMode('table')}>
                    Table View
                  </Button>
                </div>
              </div>
              {areaViewMode === 'bars' ? (
                <div style={{ display: 'grid', gap: '10px' }}>
                  {SAMPLE_AREAS.map((a) => (
                    <div key={a.area} style={{ display: 'grid', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                        <span>{a.area}</span>
                        <span className="tabular-nums" style={{ fontWeight: 500 }}>{a.completed}/{a.total} ({a.pct}%)</span>
                      </div>
                      <div style={{ height: '8px', background: 'var(--bg-sunken)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${a.pct}%`, height: '100%', background: 'var(--secondary)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <DataTable
                  caption="Checklist Completion Table"
                  columns={[
                    { key: 'area', label: 'Area' },
                    { key: 'supervisor', label: 'Supervisor' },
                    { key: 'completed', label: 'Done', numeric: true },
                    { key: 'total', label: 'Total', numeric: true },
                    { key: 'pct', label: 'Rate', numeric: true, render: (v) => `${v}%` },
                  ]}
                  data={SAMPLE_AREAS}
                />
              )}
            </section>

            {/* Open Complaints + Complaint Form */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
              <section
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-panel)',
                  padding: '16px',
                  display: 'grid',
                  gap: '10px',
                  alignContent: 'start',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>Open Complaints (2)</h2>
                {[
                  { id: 'CMP-104', title: 'Basement B1 drainage odour near lift lobby', area: 'Basement B1', status: 'needs_review', time: '07:40 IST' },
                  { id: 'CMP-105', title: 'Main Gate intercom keypad unresponsive', area: 'Main Gate', status: 'late', time: '08:10 IST' },
                ].map((c) => (
                  <div key={c.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-hairline)', display: 'grid', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
                      <strong style={{ fontSize: '14px' }}>{c.id}: {c.title}</strong>
                      <StatusBadge status={c.status} />
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} className="tabular-nums">
                      {c.area} · Logged {c.time}
                    </div>
                  </div>
                ))}
              </section>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!complaintTitle.trim()) {
                    setComplaintError('Enter an issue summary before submitting.');
                    return;
                  }
                  setComplaintError('');
                  setComplaintTitle('');
                  setToastMsg('Sample complaint logged (preview only).');
                }}
                style={{
                  background: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 'var(--radius-panel)',
                  padding: '16px',
                  display: 'grid',
                  gap: '4px',
                  alignContent: 'start',
                }}
              >
                <h2 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 600 }}>Log Resident Complaint</h2>
                <FormField label="Area" id="preview-complaint-area">
                  <Select
                    id="preview-complaint-area"
                    value={complaintArea}
                    onValueChange={setComplaintArea}
                    options={[
                      { value: 'tower-a', label: 'Tower A Common Area' },
                      { value: 'basement', label: 'Basement B1-B2' },
                      { value: 'main-gate', label: 'Main Gate' },
                    ]}
                  />
                </FormField>
                <FormField label="Issue Summary" id="preview-complaint-title" error={complaintError}>
                  <input
                    id="preview-complaint-title"
                    className="ocean-input"
                    placeholder="Describe the issue clearly..."
                    value={complaintTitle}
                    onChange={(e) => setComplaintTitle(e.target.value)}
                  />
                </FormField>
                <Button type="submit" variant="primary" icon={WarningCircle}>
                  Submit Complaint
                </Button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Replacement Candidates Drawer (Focus-trapped Radix Dialog) */}
      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={`Replacement Candidates${selectedShift ? ` — ${selectedShift.post}` : ''}`}
        description="Keyboard-navigable drawer (Tab / Shift+Tab trapped, Esc to close)."
      >
        <div style={{ display: 'grid', gap: '10px' }}>
          {SAMPLE_CANDIDATES.map((cand) => (
            <div
              key={cand.id}
              style={{
                padding: '12px',
                border: '1px solid var(--border-hairline)',
                borderRadius: 'var(--radius-panel)',
                background: 'var(--bg-page)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ fontWeight: 500, fontSize: '14px' }}>{cand.name}</div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', gap: '8px', alignItems: 'center', marginTop: '2px' }}>
                  <span>{cand.role}</span>
                  <span>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                    <MapPin size={12} weight="regular" aria-hidden="true" />
                    {cand.distance}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--status-success)', display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '4px' }}>
                  <Clock size={12} weight="regular" aria-hidden="true" />
                  {cand.shiftFit}
                </div>
              </div>
              <Button
                variant="primary"
                icon={CheckCircle}
                onClick={() => {
                  setDrawerOpen(false);
                  setToastMsg(`Assigned ${cand.name} to ${selectedShift?.post || 'shift'}.`);
                }}
              >
                Assign
              </Button>
            </div>
          ))}
        </div>
      </Drawer>

      {/* Sample Radix Dialog */}
      <Dialog
        isOpen={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Radix Focus-Trapped Dialog"
        description="Press Esc or Close to return focus cleanly to the trigger button."
      >
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
          Dialogs use 12px radius, 1px hairline border, and a single subtle elevation token with zero blur.
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <Button variant="secondary" onClick={() => setDialogOpen(false)}>Close</Button>
        </div>
      </Dialog>

      <Toast message={toastMsg} onDismiss={() => setToastMsg('')} />
    </AppShell>
  );
}

