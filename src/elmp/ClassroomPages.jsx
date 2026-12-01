// ELMP Classroom pages — S-100 My Learning (every course, owner 2026-12-01: no separate Courses page), S-102 Grades,
// S-103 Progress, S-104 Certificates (+ S-73 CE hours while switched on). Mounted by App in place of the upstream
// Dashboard; index.jsx routes "/*" here so the nested routes work. Data: Portal CA-11 dashboard, CA-07 certificates,
// CA-15 catalogue, CA-16 grades, CA-17 compliance (the last three only when /me switches them on).
import { useState } from 'react';
import {
  Navigate, Route, Routes, useLocation, useSearchParams,
} from 'react-router-dom';
import {
  CertificatesView2, GradesView, HoursView, LinkContext, MyLearningView, ProgressView, ToastProvider,
  getClassroomIntl, getPortalClient, messages, usePortal, useToast,
} from '@elmp/classroom-kit';
import { getConfig } from '@edx/frontend-platform';
import { useIntl } from '@edx/frontend-platform/i18n';

import { useClassroomUser } from './ClassroomHeader';
import ClassroomFrame from './ClassroomFrame';
import RouterLink from './RouterLink';
import useDashboard, { useCatalogue, useFeatureData } from './useDashboard';

// One file for View and Download: the Portal's PDF (signed 5-minute link, F-96 BR-1).
export const loadCertificatePdf = (certificate) => getPortalClient().certificatePdf(certificate.code, { view: true });

export const useCertificateDownload = () => {
  const toast = useToast();
  const { locale } = useIntl();
  return async (certificate) => {
    try {
      const blob = await getPortalClient().certificatePdf(certificate.code);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${certificate.code}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (e) {
      toast(getClassroomIntl(locale).formatMessage(messages.downloadFailed));
    }
  };
};

const getCompliance = (client, opts) => client.compliance(opts);
const getGrades = (client, opts) => client.grades(opts);

// ?q= comes from the top-bar search, ?category= from the Explore menu; a new query remounts the view.
export const HomePage = () => {
  const { firstName, features } = useClassroomUser();
  const { dashboard, status, reload } = useDashboard();
  const catalogue = useCatalogue(features.catalogue);
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || 'all';
  return (
    <MyLearningView
      key={`${q}|${category}`}
      dashboard={dashboard}
      catalogue={catalogue}
      status={status}
      firstName={firstName || undefined}
      now={new Date()}
      onRetry={reload}
      initialQuery={q}
      initialCategory={category}
    />
  );
};

// Old bookmarks and messages to /courses open My Learning with the same search.
export const CoursesRedirect = () => {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/', search }} replace />;
};

export const GradesPage = () => {
  const { features } = useClassroomUser();
  const { dashboard, status, reload } = useDashboard();
  const grades = useFeatureData(features.grades, getGrades);
  const passMark = Number(getConfig().ELMP_QUIZ_PASS_PERCENT) || 60;
  return <GradesView dashboard={dashboard} grades={grades} status={status} passMark={passMark} onRetry={reload} />;
};

export const ProgressPage = () => {
  const { features } = useClassroomUser();
  const { dashboard, status, reload } = useDashboard();
  const certificates = usePortal((opts) => getPortalClient().certificates(opts));
  const compliance = useFeatureData(features.compliance, getCompliance);
  const grades = useFeatureData(features.grades, getGrades);
  return (
    <ProgressView
      dashboard={dashboard}
      compliance={compliance}
      grades={grades}
      certificates={certificates.data?.data}
      passMark={Number(getConfig().ELMP_QUIZ_PASS_PERCENT) || 60}
      status={status}
      now={new Date()}
      features={features}
      onRetry={reload}
    />
  );
};

export const CertificatesPage = () => {
  const { features } = useClassroomUser();
  const { dashboard } = useDashboard();
  const certificates = usePortal((opts) => getPortalClient().certificates(opts));
  const download = useCertificateDownload();
  const config = getConfig();
  return (
    <CertificatesView2
      items={certificates.data?.data || []}
      courses={dashboard?.courses || []}
      status={certificates.status === 'refreshing' ? 'ready' : certificates.status}
      error={certificates.error}
      loadPdf={loadCertificatePdf}
      verifyUrl={features.verify && config.ELMP_PORTAL_HOME_URL ? `${config.ELMP_PORTAL_HOME_URL}/certificates/verify` : undefined}
      onDownload={download}
      onRetry={certificates.reload}
    />
  );
};

export const HoursPage = () => {
  const [year, setYear] = useState(undefined);
  const { features, status } = useClassroomUser();
  const hours = usePortal((opts) => getPortalClient().hours(year, opts), [year]);
  // Plan 4 F-112: CE hours switched off (or unknown because the Portal is down) → home
  if (status !== 'loading' && !features.ce_hours) { return <Navigate to="/" replace />; }
  return (
    <HoursView
      data={hours.data?.data}
      status={hours.status}
      error={hours.error}
      year={year}
      onYearChange={setYear}
      onRetry={hours.reload}
    />
  );
};

const ClassroomPages = () => (
  <LinkContext.Provider value={RouterLink}>
    <ToastProvider>
      <ClassroomFrame>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="courses" element={<CoursesRedirect />} />
          <Route path="grades" element={<GradesPage />} />
          <Route path="progress" element={<ProgressPage />} />
          <Route path="certificates" element={<CertificatesPage />} />
          <Route path="hours" element={<HoursPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ClassroomFrame>
    </ToastProvider>
  </LinkContext.Provider>
);

export default ClassroomPages;
