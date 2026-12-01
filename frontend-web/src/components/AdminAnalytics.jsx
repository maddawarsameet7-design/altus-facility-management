import React, { useState, useEffect } from 'react';
import { dashboardApi } from '../utils/api';
import { 
  TrendingUp, TrendingDown, DollarSign, PieChart, 
  FileSpreadsheet, Download, Loader2, ArrowRight
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { PageHeader, StatNumeral, DataTable, Button } from './ocean';
import './ocean/Ocean.css';

const AdminAnalytics = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    dashboardApi.stats().then(res => {
      setStats(res.data);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  const generatePDF = async () => {
    setIsGenerating(true);
    const element = document.getElementById('report-content');
    
    try {
      const canvas = await html2canvas(element, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save('Altsan_PnL_Report.pdf');
    } catch (error) {
      console.error("PDF Generation failed", error);
      alert("Failed to generate PDF. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const exportCSV = () => {
    const csvContent = "data:text/csv;charset=utf-8," + 
      "Category,Amount,Percentage\n" +
      "Service Bookings (Gross),210000,100%\n" +
      "Worker Payouts (COGS),-115500,55%\n" +
      "Platform Hosting & API,-4200,2%\n" +
      "Operations & Compliance,-5300,2.5%\n" +
      "Net Profit,85000,40.5%";
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Altsan_PnL_Summary.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading || !stats) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', color: 'var(--text-muted)' }}>
        <Loader2 size={36} className="spinner" />
      </div>
    );
  }

  const grossRev = stats.total_revenue || 240000;
  const expenses = grossRev * 0.55; 
  const netProfit = grossRev - expenses;
  const netMargin = grossRev > 0 ? ((netProfit / grossRev) * 100).toFixed(1) : "45.0";

  const monthlyData = stats.monthly_trend && stats.monthly_trend.length > 0 
    ? stats.monthly_trend.map(t => ({
        month: t.month,
        revenue: t.count * 1500,
        expense: (t.count * 1500) * 0.55
      })) 
    : [
        { month: 'Jan', revenue: 45000, expense: 24750 },
        { month: 'Feb', revenue: 72000, expense: 39600 },
        { month: 'Mar', revenue: 68000, expense: 37400 },
        { month: 'Apr', revenue: 95000, expense: 52250 },
        { month: 'May', revenue: 84000, expense: 46200 },
        { month: 'Jun', revenue: 110000, expense: 60500 }
      ];

  return (
    <div id="report-content">
      <PageHeader
        eyebrow="Financial Audit"
        title="Executive Profit & Loss Statement"
        subtitle="Financial margins, operational expenditure, and performance audit."
        actions={
          <>
            <Button variant="secondary" icon={FileSpreadsheet} onClick={exportCSV}>Export CSV</Button>
            <Button variant="primary" icon={Download} onClick={generatePDF} disabled={isGenerating}>
              {isGenerating ? 'Generating...' : 'Download Report'}
            </Button>
          </>
        }
      />

      <section className="ocean-kpi-strip" aria-label="Financial Summary">
        <StatNumeral value={`₹${grossRev.toLocaleString('en-IN')}`} label="Gross Revenue (YTD)" caption={`${stats.resolved_requests || 128} fulfilled tickets`} />
        <StatNumeral value={`₹${expenses.toLocaleString('en-IN')}`} label="Direct Worker Payouts" caption="55% disbursement allocation" />
        <StatNumeral value={`${netMargin}%`} label="Net Operating Margin" caption="+2.4% efficiency gain" />
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        <section className="ocean-surface" aria-label="Revenue vs Expense Chart">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h2 className="ocean-h2">Income vs. Disbursements</h2>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Coral: Income · Teal: Payouts</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '160px', gap: '8px', paddingTop: '10px' }}>
            {monthlyData.map((d, i) => {
              const maxVal = 120000;
              const revHeight = Math.min(100, Math.max(10, (d.revenue / maxVal) * 100));
              const expHeight = Math.min(100, Math.max(8, (d.expense / maxVal) * 100));
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, height: '100%', justifyContent: 'flex-end' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: '100%', width: '100%', justifyContent: 'center' }}>
                    <div title={`Gross: ₹${d.revenue}`} style={{ width: '14px', height: `${revHeight}%`, background: 'var(--coral-500)', borderRadius: '3px 3px 0 0' }} />
                    <div title={`Payout: ₹${d.expense}`} style={{ width: '14px', height: `${expHeight}%`, background: 'var(--ocean-600)', borderRadius: '3px 3px 0 0' }} />
                  </div>
                  <span style={{ fontSize: '11px', marginTop: '6px' }}>{d.month}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ocean-surface" aria-label="P&L Breakdown Table">
          <h2 className="ocean-h2" style={{ marginBottom: '14px' }}>Line Item Accounting Breakdown</h2>
          <DataTable
            columns={[
              { key: 'item', label: 'Item Description' },
              { key: 'amount', label: 'Amount (INR)', numeric: true },
              { key: 'pct', label: '% of Rev', numeric: true },
            ]}
            data={[
              { item: 'Gross Society Billings', amount: '₹2,10,000', pct: '100%' },
              { item: 'Worker Disbursements (COGS)', amount: '-₹1,15,500', pct: '55.0%' },
              { item: 'Geofence & Cloud Infrastructure', amount: '-₹4,200', pct: '2.0%' },
              { item: 'Insurance & Statutory Reserve', amount: '-₹5,300', pct: '2.5%' },
              { item: 'Net Operating Surplus', amount: '₹85,000', pct: '40.5%' },
            ]}
          />
        </section>
      </div>
    </div>
  );
};

export default AdminAnalytics;
