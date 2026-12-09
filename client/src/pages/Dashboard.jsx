import { useSelector } from 'react-redux'
import EmployeeDashboard from './dashboards/EmployeeDashboard.jsx'
import ManagerDashboard from './dashboards/ManagerDashboard.jsx'
import HrDashboard from './dashboards/HrDashboard.jsx'

export default function Dashboard() {
  const role = useSelector((state) => state.auth.user?.role)
  if (role === 'hr') return <HrDashboard />
  if (role === 'manager') return <ManagerDashboard />
  return <EmployeeDashboard />
}
