import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ErrorPage } from './components/ErrorPage'
import { NotFoundPage } from './components/NotFoundPage'
import { EditAppointmentPage } from './modules/appointments/EditAppointmentPage'
import { NewAppointmentPage } from './modules/appointments/NewAppointmentPage'
import { SchedulePage } from './modules/appointments/SchedulePage'
import { ChangePasswordPage } from './modules/auth/ChangePasswordPage'
import { ChairsPage } from './modules/chairs/ChairsPage'
import { AuditLogsPage } from './modules/audit-logs/AuditLogsPage'
import { PrintHistoryPage } from './modules/clinical-notes/PrintHistoryPage'
import { ClinicalHistoryPage } from './modules/clinical-notes/ClinicalHistoryPage'
import { InsurerPaymentsPage } from './modules/insurer-payments/InsurerPaymentsPage'
import { NewInsurerPaymentPage } from './modules/insurer-payments/NewInsurerPaymentPage'
import { CoveragesPage } from './modules/insurers/CoveragesPage'
import { EditInsurerPage } from './modules/insurers/EditInsurerPage'
import { InsurerPage } from './modules/insurers/InsurerPage'
import { InsurersPage } from './modules/insurers/InsurersPage'
import { NewInsurerPage } from './modules/insurers/NewInsurerPage'
import { EditOpeningProfilePage } from './modules/opening-profiles/EditOpeningProfilePage'
import { NewOpeningProfilePage } from './modules/opening-profiles/NewOpeningProfilePage'
import { OpeningProfilesPage } from './modules/opening-profiles/OpeningProfilesPage'
import { OdontogramPage } from './modules/odontogram/OdontogramPage'
import { FilesPage } from './modules/patient-files/FilesPage'
import { SingleVisitPage } from './modules/payments/SingleVisitPage'
import { AbsencesPage } from './modules/patients/AbsencesPage'
import { EditPatientPage } from './modules/patients/EditPatientPage'
import { NewPatientPage } from './modules/patients/NewPatientPage'
import { PatientPage } from './modules/patients/PatientPage'
import { PatientsPage } from './modules/patients/PatientsPage'
import { PractitionersPage } from './modules/practitioners/PractitionersPage'
import { ProceduresPage } from './modules/procedures/ProceduresPage'
import { ExportPage } from './modules/exports/ExportPage'
import { DebtsPage } from './modules/reports/DebtsPage'
import { ReportsPage } from './modules/reports/ReportsPage'
import { EditScheduleBlockPage } from './modules/schedule-blocks/EditScheduleBlockPage'
import { NewScheduleBlockPage } from './modules/schedule-blocks/NewScheduleBlockPage'
import { ScheduleBlocksPage } from './modules/schedule-blocks/ScheduleBlocksPage'
import { EditTreatmentPlanPage } from './modules/treatment-plans/EditTreatmentPlanPage'
import { NewTreatmentPlanPage } from './modules/treatment-plans/NewTreatmentPlanPage'
import { TreatmentPlanPage } from './modules/treatment-plans/TreatmentPlanPage'
import { TreatmentPlansPage } from './modules/treatment-plans/TreatmentPlansPage'
import { UsersPage } from './modules/users/UsersPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        // A page that crashes is replaced on its own, keeping the menu.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <Navigate to="/agenda" replace /> },
          { path: 'agenda', element: <SchedulePage /> },
          { path: 'agenda/nuevo', element: <NewAppointmentPage /> },
          {
            path: 'agenda/:appointmentId/editar',
            element: <EditAppointmentPage />,
          },
          { path: 'pacientes', element: <PatientsPage /> },
          { path: 'pacientes/nuevo', element: <NewPatientPage /> },
          { path: 'pacientes/ausencias', element: <AbsencesPage /> },
          { path: 'pacientes/:patientId', element: <PatientPage /> },
          { path: 'cambios', element: <AuditLogsPage /> },
          { path: 'pacientes/:patientId/editar', element: <EditPatientPage /> },
          {
            path: 'pacientes/:patientId/historia',
            element: <ClinicalHistoryPage />,
          },
          {
            path: 'pacientes/:patientId/historia/imprimir',
            element: <PrintHistoryPage />,
          },
          {
            path: 'pacientes/:patientId/odontograma',
            element: <OdontogramPage />,
          },
          { path: 'pacientes/:patientId/archivos', element: <FilesPage /> },
          { path: 'presupuestos', element: <TreatmentPlansPage /> },
          { path: 'presupuestos/consulta', element: <SingleVisitPage /> },
          { path: 'presupuestos/nuevo', element: <NewTreatmentPlanPage /> },
          {
            path: 'presupuestos/:treatmentPlanId',
            element: <TreatmentPlanPage />,
          },
          {
            path: 'presupuestos/:treatmentPlanId/editar',
            element: <EditTreatmentPlanPage />,
          },
          { path: 'profesionales', element: <PractitionersPage /> },
          { path: 'sillones', element: <ChairsPage /> },
          { path: 'horarios', element: <OpeningProfilesPage /> },
          { path: 'horarios/nuevo', element: <NewOpeningProfilePage /> },
          { path: 'horarios/:profileId', element: <EditOpeningProfilePage /> },
          { path: 'bloqueos', element: <ScheduleBlocksPage /> },
          { path: 'bloqueos/nuevo', element: <NewScheduleBlockPage /> },
          { path: 'bloqueos/:blockId', element: <EditScheduleBlockPage /> },
          { path: 'prestaciones', element: <ProceduresPage /> },
          { path: 'obras-sociales', element: <InsurersPage /> },
          { path: 'obras-sociales/nueva', element: <NewInsurerPage /> },
          { path: 'obras-sociales/:insurerId', element: <InsurerPage /> },
          {
            path: 'obras-sociales/:insurerId/editar',
            element: <EditInsurerPage />,
          },
          {
            path: 'obras-sociales/:insurerId/planes/:planId',
            element: <CoveragesPage />,
          },
          {
            path: 'obras-sociales/:insurerId/pagos',
            element: <InsurerPaymentsPage />,
          },
          {
            path: 'obras-sociales/:insurerId/pagos/nuevo',
            element: <NewInsurerPaymentPage />,
          },
          { path: 'informes', element: <ReportsPage /> },
          { path: 'informes/deudas', element: <DebtsPage /> },
          { path: 'informes/exportar', element: <ExportPage /> },
          { path: 'usuarios', element: <UsersPage /> },
          { path: 'contrasena', element: <ChangePasswordPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
