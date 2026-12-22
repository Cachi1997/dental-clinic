import { createBrowserRouter, Navigate } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ErrorPage } from './components/ErrorPage'
import { NotFoundPage } from './components/NotFoundPage'
import { InsurersPage } from './modules/insurers/InsurersPage'
import { PatientsPage } from './modules/patients/PatientsPage'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <ErrorPage />,
    children: [
      {
        // A page that crashes is replaced on its own, keeping the menu.
        errorElement: <ErrorPage />,
        children: [
          { index: true, element: <Navigate to="/pacientes" replace /> },
          { path: 'pacientes', element: <PatientsPage /> },
          { path: 'obras-sociales', element: <InsurersPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
