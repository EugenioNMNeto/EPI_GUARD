import { useState, useMemo } from 'react'

export function usePagination(items, initialPageSize = 10) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const totalPages = useMemo(() => Math.max(1, Math.ceil(items.length / pageSize)), [items, pageSize])
  const currentPage = Math.min(page, totalPages)
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return items.slice(start, start + pageSize)
  }, [items, currentPage, pageSize])

  function updatePageSize(size) {
    setPageSize(size)
    setPage(1)
  }

  function goTo(p) {
    setPage(p => Math.min(Math.max(1, typeof p === 'function' ? p() : p), totalPages))
  }

  return { page: currentPage, setPage: goTo, pageSize, setPageSize: updatePageSize, totalPages, paginated }
}
