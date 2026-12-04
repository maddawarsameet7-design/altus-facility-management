import React, { useEffect, useState } from 'react';
import { reportApi } from '../utils/api';
import useStore from '../store/useStore';
import { getTerms } from '../utils/terminology';
import { PageHeader, Button, StatNumeral } from './ocean';

const AuditorPortal = () => {
  const { currentSociety } = useStore();
  const terms = getTerms(currentSociety?.client_type || 'SOCIETY');
  const [report, setReport] = useState(null);

  useEffect(() => {
    let mounted = true;
    reportApi.getMonthly(currentSociety?.id).then((res) => {
      if (mounted) setReport(res.data);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [currentSociety?.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <PageHeader
        eyebrow="Read-Only Auditor"
        title={terms.report}
        subtitle={`Compliance & attendance annexure overview for ${currentSociety?.name || terms.client}.`}
        actions={
          <Button
            variant="primary"
            onClick={() => window.open(reportApi.pdfUrl(currentSociety?.id), '_blank')}
          >
            Export PDF Report
          </Button>
        }
      />

      {report ? (
        <div className="ocean-kpi-strip">
          <StatNumeral value={`${report.attendance_annexure?.coverage_pct ?? 0}%`} label="Shift Coverage" />
          <StatNumeral value={String(report.attendance_annexure?.verified_present_slots ?? 0)} label="Verified Shifts" />
          <StatNumeral value={`${report.complaints_summary?.resolved ?? 0}/${report.complaints_summary?.total ?? 0}`} label="Requests Resolved" />
        </div>
      ) : (
        <div className="ocean-surface">Loading read-only audit summary...</div>
      )}
    </div>
  );
};

export default AuditorPortal;

