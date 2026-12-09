import { useCallback, useEffect, useState } from 'react'
import { api, apiMessage } from '../api/client.js'

/**
 * Small read helper: GET a path, keep the last payload, expose a reload().
 * `deps` re-runs the request when filters change.
 */
export function useFetch(path, { enabled = true, deps = [] } = {}) {
  const [state, setState] = useState({ data: null, meta: null, extra: null, loading: enabled, error: null })

  const load = useCallback(
    async (silent = false) => {
      if (!enabled || !path) return
      if (!silent) setState((prev) => ({ ...prev, loading: true, error: null }))
      try {
        const { data } = await api.get(path)
        const { data: payload, meta = null, ...extra } = data
        setState({ data: payload ?? null, meta, extra, loading: false, error: null })
      } catch (error) {
        setState((prev) => ({ ...prev, loading: false, error: apiMessage(error) }))
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, enabled],
  )

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, ...deps])

  return { ...state, reload: load }
}
