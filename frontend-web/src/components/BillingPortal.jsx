import React, { useEffect, useState } from 'react';
import { invoiceApi, costCentreApi } from '../utils/api';
import useStore from '../store/useStore';
import { getTerms } from '../utils/terminology';
import { PageHeader, DataTable, StatusBadge, StatNumeral } from './ocean';

const BillingPortal = () => {
  const { currentSociety } = useStore();
  const terms = getTerms(currentSociety?.client_type || 'SOCIETY');
  const [invoices, setInvoices] = useState([]);
  const [costCentres, setCostCentres] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      invoiceApi.list().catch(() => ({ data: [] })),
      costCentreApi.list().catch(() => ({ data: [] })),
    ]).then(([invRes, ccRes]) => {
      if (!mounted) return;
      setInvoices(invRes.data?.results || invRes.data || []);
      setCostCentres(ccRes.data?.results || ccRes.data || []);
      setLoading(false);
    });
    return () => { mounted = false; };
  }, [currentSociety?.id]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <PageHeader
        eyebrow={`${terms.client} Billing`}
        title="Invoices, PO & Cost Centres"
        subtitle="Billing summary, PO references, and aggregate attendance annexures. Worker personal data and photos are excluded."
      />

      <div className="ocean-kpi-strip">
        <StatNumeral value={String(invoices.length)} label="Invoices" />
        <StatNumeral value={String(costCentres.length)} label="Cost Centres" />
      </div>

      <section className="ocean-surface">
        <h2 className="ocean-h2" style={{ marginBottom: '12px' }}>Invoices &amp; Attendance Annexures</h2>
        <DataTable
          loading={loading}
          emptyMessage="No invoices issued yet."
          columns={[
            { key: 'invoice_number', label: 'Invoice #' },
            { key: 'cost_centre_code', label: 'Cost Centre' },
            { key: 'po_number', label: 'PO Number' },
            { key: 'total_amount', label: 'Total (INR)' },
            {
              key: 'status',
              label: 'Status',
              render: (row) => <StatusBadge status={row.status === 'PAID' ? 'success' : 'warning'} label={row.status} />,
            },
          ]}
          rows={invoices}
        />
      </section>

      <section className="ocean-surface">
        <h2 className="ocean-h2" style={{ marginBottom: '12px' }}>Cost Centres</h2>
        <DataTable
          loading={loading}
          emptyMessage="No cost centres configured."
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'name', label: 'Name' },
            { key: 'po_number', label: 'PO #' },
            { key: 'billing_email', label: 'Billing Email' },
            { key: 'gstin', label: 'GSTIN' },
          ]}
          rows={costCentres}
        />
      </section>
    </div>
  );
};

export default BillingPortal;

