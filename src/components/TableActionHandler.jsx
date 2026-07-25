import React from 'react'

const TableActionHandler = async (action, row) => {
  try {
    if (action.confirm) {
      const message = typeof action.confirmMessage === 'function'
        ? action.confirmMessage(row)
        : action.confirmMessage || `Are you sure to ${action.label}?`
      const ok = window.confirm(message)
      if (!ok) return
    }

    const params = action.getParams
      ? action.getParams(row)
      : row

    const res = await action.api(params)

    console.log('Action success:', res)

    if (action.onSuccess) {
      await action.onSuccess(res, row)
    }

  } catch (err) {
    console.error('Action failed', err)
    const message = err.response?.data?.error || err.message || 'Action failed'
    window.alert(message)
  }
}

export default TableActionHandler
