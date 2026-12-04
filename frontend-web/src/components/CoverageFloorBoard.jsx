import React, { useEffect, useState } from 'react';
import { societyApi, rosterApi, clientGroupApi } from '../utils/api';
import useStore from '../store/useStore';
import { getTerms } from '../utils/terminology';
import { PageHeader, DataTable, StatusBadge, StatNumeral } from './ocean';

const CoverageFloorBoard = () => {
  const { currentSociety } = useStore();
  const clientType = currentSociety?.client_type || 'SOCIETY';
  const terms = getTerms(clientType);
  const [posts, setPosts] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      societyApi.getSites().catch(() => ({ data: [] })),
      clientGroupApi.getRollup().catch(() => ({ data: { groups: [] } })),
    ]).then(async ([sitesRes, groupRes]) => {
      if (!mounted) return;
      setGroups(groupRes.data?.groups || []);
      const sites = sitesRes.data?.results || sitesRes.data || [];
      if (sites.length > 0) {
        const boardRes = await rosterApi.getToday(sites[0].id).catch(() => ({ data: { posts: [] } }));
        if (mounted) setPosts(boardRes.data?.posts || []);
      }
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [currentSociety?.id]);

  const criticalCount = posts.filter((p) => p.critical).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <PageHeader
        eyebrow={terms.client}
        title={terms.coverage_board}
        subtitle={`Live shift and ${terms.place.toLowerCase()} coverage for ${currentSociety?.name || terms.client}.`}
      />

      <div className="ocean-kpi-strip">
        <StatNumeral value={String(posts.length)} label="Active Posts" />
        <StatNumeral value={String(criticalCount)} label="Critical Posts" />
        <StatNumeral value={String(groups.length)} label="Parent Org Groups" />
      </div>

      <section className="ocean-surface">
        <h2 className="ocean-h2" style={{ marginBottom: '12px' }}>Post Coverage</h2>
        <DataTable
          loading={loading}
          emptyMessage="No roster posts scheduled for today."
          columns={[
            { key: 'post_name', label: 'Post' },
            {
              key: 'critical',
              label: 'Criticality',
              render: (row) => (
                <StatusBadge
                  status={row.critical ? 'danger' : 'neutral'}
                  label={row.critical ? 'CRITICAL' : 'STANDARD'}
                />
              ),
            },
            {
              key: 'shifts',
              label: 'Shifts',
              render: (row) => `${(row.shifts || []).length} shift(s)`,
            },
          ]}
          rows={posts}
        />
      </section>
    </div>
  );
};

export default CoverageFloorBoard;

