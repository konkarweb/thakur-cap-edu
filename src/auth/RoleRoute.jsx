import React from 'react'
import { Navigate } from 'react-router-dom'
import { canUseStudentTool } from '../utils/studentToolAccess'



const RoleRoute = ({ children, roles, requiredTool }) => {
  const user = JSON.parse(localStorage.getItem("auth"))

  if (!roles.includes(user?.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  if (requiredTool && !canUseStudentTool(user, requiredTool)) return <Navigate to="/dashboard" replace />
  return children
}


export default RoleRoute
