import type { CaseView } from '@/api/types';
import { formatINR } from './format';

export function shareCaseOnWhatsApp(options: {
  caseCode: string;
  pin?: string;
  totalClaimable?: number;
  missingDocs?: string[];
  activeCovers?: string[];
  missingCovers?: string[];
  missingGap?: number;
  lang: 'hi' | 'en';
}): void {
  const {
    caseCode,
    pin,
    totalClaimable,
    missingDocs,
    activeCovers,
    missingCovers,
    missingGap,
    lang,
  } = options;
  const lines: string[] = [];

  if (lang === 'hi') {
    lines.push(`*हक़ (Haq) — जन सुरक्षा बीमा रिपोर्ट*`);
    lines.push(`केस कोड: *${caseCode}*`);
    if (pin) lines.push(`सुरक्षा पिन: *${pin}*`);
    if (totalClaimable !== undefined && totalClaimable > 0) {
      lines.push(`अनुमानित बीमा राशि: *${formatINR(totalClaimable)}*`);
    }
    if (activeCovers && activeCovers.length > 0) {
      lines.push(`✅ सक्रिय कवर: ${activeCovers.join(', ')}`);
    }
    if (missingCovers && missingCovers.length > 0) {
      lines.push(`⚠️ चालू नहीं मिलीं: ${missingCovers.join(', ')}`);
      if (missingGap && missingGap > 0) {
        lines.push(`सुरक्षा कमी: *${formatINR(missingGap)} तक*`);
      }
      lines.push(
        `अगला कदम: होम बैंक शाखा या बैंक मित्र (CSP) पर पासबुक, आधार, नॉमिनी नाम और ₹500 बैलेंस के साथ जाकर चालू करवाएँ।`,
      );
    }
    if (missingDocs && missingDocs.length > 0) {
      lines.push(`बाक़ी काग़ज़ात: ${missingDocs.join(', ')}`);
    }
    lines.push(`अपना केस देखने के लिए Haq ऐप पर यह कोड डालें।`);
  } else {
    lines.push(`*Haq — Jan Suraksha Insurance Report*`);
    lines.push(`Case Code: *${caseCode}*`);
    if (pin) lines.push(`Security PIN: *${pin}*`);
    if (totalClaimable !== undefined && totalClaimable > 0) {
      lines.push(`Estimated Cover: *${formatINR(totalClaimable)}*`);
    }
    if (activeCovers && activeCovers.length > 0) {
      lines.push(`✅ Active Covers: ${activeCovers.join(', ')}`);
    }
    if (missingCovers && missingCovers.length > 0) {
      lines.push(`⚠️ Not Active Yet: ${missingCovers.join(', ')}`);
      if (missingGap && missingGap > 0) {
        lines.push(`Protection Gap: *Up to ${formatINR(missingGap)}*`);
      }
      lines.push(
        `Next Step: Visit your home bank branch or Bank Mitra (CSP) with your passbook, Aadhaar, nominee details, and ₹500+ balance to activate.`,
      );
    }
    if (missingDocs && missingDocs.length > 0) {
      lines.push(`Documents Needed: ${missingDocs.join(', ')}`);
    }
    lines.push(`Open the Haq app with this code to view or continue your case.`);
  }

  const url = `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function downloadHtmlDoc(html: string, filename: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSamePersonAffidavit(caseData: CaseView, lang: 'hi' | 'en'): void {
  const passbook = caseData.documents.find((d) => d.kind === 'passbook')?.fields as
    | Record<string, unknown>
    | undefined;
  const deathCert = caseData.documents.find((d) => d.kind === 'death_certificate')?.fields as
    | Record<string, unknown>
    | undefined;

  const passbookName = String(passbook?.account_holder ?? caseData.subject.name ?? '________________');
  const deathName = String(deathCert?.deceased_name ?? '________________');
  const bank = String(passbook?.bank ?? '________________');
  const branch = String(passbook?.branch ?? '________________');
  const last4 = String(passbook?.account_last4 ?? 'XXXX');
  const nominee = String(caseData.nominee.name ?? passbook?.nominee_name ?? '________________');
  const today = new Date().toLocaleDateString('en-IN');

  const html = `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8"><title>Same-Person Affidavit - ${caseData.code}</title>
<style>
  body { font-family: Arial, sans-serif; max-width: 720px; margin: 36px auto; padding: 24px; line-height: 1.65; color: #111; }
  h1 { text-align: center; font-size: 20px; text-transform: uppercase; border-bottom: 2px solid #0f766e; padding-bottom: 8px; }
  .meta { background: #f8fafc; border: 1px solid #cbd5e1; padding: 12px 16px; border-radius: 8px; margin: 16px 0; font-size: 14px; }
  .sig { margin-top: 48px; display: flex; justify-content: space-between; }
  @media print { button { display: none; } }
</style></head>
<body>
  <button onclick="window.print()" style="padding:8px 14px;background:#0f766e;color:#fff;border:0;border-radius:6px;cursor:pointer;">Print / Save as PDF</button>
  <h1>Self-Declaration / Same-Person Affidavit (शपथ पत्र)</h1>
  <div class="meta">
    <strong>Case Reference:</strong> ${caseData.code} &nbsp;|&nbsp; <strong>Date:</strong> ${today}<br/>
    <strong>Bank &amp; Branch:</strong> ${bank}, ${branch} &nbsp;|&nbsp; <strong>Account Ending:</strong> ****${last4}
  </div>
  <p>I, <strong>${nominee}</strong>, nominee / legal heir of the deceased account holder, do hereby solemnly affirm and declare as follows:</p>
  <ol>
    <li>That the deceased held Savings Bank Account ending in <strong>****${last4}</strong> with <strong>${bank} (${branch})</strong>, under the name <strong>"${passbookName}"</strong>.</li>
    <li>That in the official Death Certificate, the name of the deceased has been recorded with a minor spelling variation as <strong>"${deathName}"</strong>.</li>
    <li>That <strong>"${passbookName}"</strong> and <strong>"${deathName}"</strong> refer to one and the same person, and both records belong to my deceased family member.</li>
    <li>That this affidavit is submitted for processing the Jan Suraksha Insurance claim (PMJJBY / PMSBY / RuPay PMJDY) without rejection due to minor spelling variation.</li>
  </ol>
  <p>मैं, <strong>${nominee}</strong>, शपथपूर्वक घोषणा करता/करती हूँ कि बैंक पासबुक में दर्ज नाम <strong>"${passbookName}"</strong> तथा मृत्यु प्रमाण पत्र में दर्ज नाम <strong>"${deathName}"</strong> एक ही व्यक्ति के हैं। वर्तनी के मामूली अंतर के कारण बीमा दावा अस्वीकार न किया जाए।</p>
  <div class="sig">
    <div>Place: ${branch}<br/>Date: ${today}</div>
    <div style="text-align:right;">__________________________<br/>Signature / Thumb Impression of Claimant<br/>(${nominee})</div>
  </div>
</body></html>`;

  downloadHtmlDoc(html, `${caseData.code}-same-person-affidavit.html`);
}

export function downloadRbiOmbudsmanDraft(caseData: CaseView, lang: 'hi' | 'en'): void {
  const passbook = caseData.documents.find((d) => d.kind === 'passbook')?.fields as
    | Record<string, unknown>
    | undefined;
  const bank = String(passbook?.bank ?? '________________');
  const branch = String(passbook?.branch ?? '________________');
  const ifsc = String(passbook?.ifsc ?? '________________');
  const last4 = String(passbook?.account_last4 ?? 'XXXX');
  const holder = String(passbook?.account_holder ?? caseData.subject.name ?? '________________');
  const nominee = String(caseData.nominee.name ?? passbook?.nominee_name ?? '________________');
  const today = new Date().toLocaleDateString('en-IN');

  const html = `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8"><title>RBI Ombudsman Grievance - ${caseData.code}</title>
<style>
  body { font-family: Arial, sans-serif; max-width: 720px; margin: 36px auto; padding: 24px; line-height: 1.6; color: #111; }
  h1 { font-size: 18px; border-bottom: 2px solid #0f766e; padding-bottom: 8px; }
  .box { background: #fffbeb; border: 1px solid #fcd34d; padding: 12px 16px; border-radius: 8px; margin: 14px 0; font-size: 13px; }
  @media print { button { display: none; } }
</style></head>
<body>
  <button onclick="window.print()" style="padding:8px 14px;background:#0f766e;color:#fff;border:0;border-radius:6px;cursor:pointer;">Print / Save as PDF</button>
  <h1>Complaint Under Reserve Bank - Integrated Ombudsman Scheme (RB-IOS)</h1>
  <div class="box">
    <strong>Portal:</strong> https://cms.rbi.org.in &nbsp;|&nbsp; <strong>Helpline:</strong> 14448 (Toll-Free)
  </div>
  <p><strong>Date:</strong> ${today}<br/>
  <strong>To:</strong> The Banking Ombudsman / Nodal Officer (Jan Suraksha Grievance Cell)<br/>
  <strong>Bank:</strong> ${bank}, Branch: ${branch} (IFSC: ${ifsc})</p>
  <p><strong>Subject:</strong> Non-acceptance / Unreasonable Delay in Jan Suraksha Micro-Insurance Claim (Case ${caseData.code})</p>
  <p>Respected Sir/Madam,</p>
  <p>I am the nominee/claimant (<strong>${nominee}</strong>) for late <strong>${holder}</strong>, who maintained Savings Account ending in <strong>****${last4}</strong> at your <strong>${branch}</strong> branch.</p>
  <p>As evidenced by the passbook premium auto-debit entries, the account holder was enrolled under Jan Suraksha micro-insurance (PMJJBY / PMSBY / RuPay PMJDY). Despite submitting the claim and supporting documents, the branch has either refused to accept the claim or delayed processing beyond the 30-day statutory SLA.</p>
  <p>Under Department of Financial Services (DFS) &amp; IBA Jan Suraksha guidelines, the passbook premium debit entry is valid proof of cover and branches cannot refuse claim acceptance or demand a separate policy certificate.</p>
  <p>I request immediate intervention to register and settle the claim of <strong>${formatINR(caseData.evaluation.total_claimable)}</strong> without further delay.</p>
  <p>Yours sincerely,<br/><br/><strong>${nominee}</strong><br/>Case Ref: ${caseData.code}</p>
</body></html>`;

  downloadHtmlDoc(html, `${caseData.code}-rbi-ombudsman-complaint.html`);
}
